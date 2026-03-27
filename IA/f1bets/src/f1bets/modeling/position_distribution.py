"""
Distribution de positions P1–P20 à partir des scores de ranking (softmax / Gaussienne discrète).
Probabilités de victoire jointes : softmax sur les scores du ranker (somme = 1 sur la grille).
"""

from __future__ import annotations

import numpy as np


def rank_scores_to_expected_ranks(scores: np.ndarray) -> np.ndarray:
    """Scores plus élevés = meilleur classement (rang 1)."""
    n = len(scores)
    order = np.argsort(-scores)
    ranks = np.empty(n, dtype=float)
    ranks[order] = np.arange(1, n + 1, dtype=float)
    return ranks


def distribution_from_rank_and_probs(
    expected_rank: float,
    n_positions: int = 20,
    temperature: float = 2.5,
    p_podium: float | None = None,
    p_top10: float | None = None,
) -> dict[str, float]:
    """
    Distribution discrète sur P1..Pn (somme = 1), centrée sur expected_rank.
    Optionnel : rescaling léger pour rapprocher masse podium/top10 des probas calibrées.
    """
    x = np.arange(1, n_positions + 1, dtype=float)
    logits = -((x - expected_rank) ** 2) / (2.0 * temperature**2)
    p = np.exp(logits - np.max(logits))
    p = p / p.sum()

    if p_podium is not None and p_top10 is not None:
        mass_p = float(p[:3].sum())
        mass_t = float(p[:10].sum())
        if mass_p > 1e-6 and p_podium is not None:
            scale_p = min(2.0, max(0.5, p_podium / mass_p))
            p[:3] *= scale_p
        if mass_t > 1e-6:
            scale_t = min(2.0, max(0.5, p_top10 / mass_t))
            p[:10] *= scale_t
        p = p / p.sum()

    return {f"P{int(k)}": float(v) for k, v in zip(x, p)}


def batch_position_distributions(
    scores: np.ndarray,
    temperature: float = 2.5,
    p_podium: np.ndarray | None = None,
    p_top10: np.ndarray | None = None,
) -> list[dict[str, float]]:
    ranks = rank_scores_to_expected_ranks(scores)
    out: list[dict[str, float]] = []
    for i, r in enumerate(ranks):
        pp = float(p_podium[i]) if p_podium is not None else None
        pt = float(p_top10[i]) if p_top10 is not None else None
        out.append(
            distribution_from_rank_and_probs(
                r, temperature=temperature, p_podium=pp, p_top10=pt
            )
        )
    return out


def softmax_win_probabilities(scores: np.ndarray, temperature: float) -> np.ndarray:
    """
    Distribution sur les pilotes du même GP : P(vainqueur = i) ∝ exp(score_i / T).
    Les scores plus élevés = meilleure chance de victoire.
    """
    s = np.asarray(scores, dtype=float)
    t = max(float(temperature), 1e-9)
    z = s / t
    z = z - np.max(z)
    e = np.exp(z)
    tot = e.sum()
    if tot <= 0 or not np.isfinite(tot):
        n = len(s)
        return np.full(n, 1.0 / max(n, 1), dtype=float)
    return (e / tot).astype(float)


def mean_nll_winners(
    group_scores: list[np.ndarray],
    winner_indices: list[int],
    temperature: float,
) -> float:
    """NLL moyenne -log P(winner) sur une liste de courses (une entrée par GP)."""
    if not group_scores:
        return float("inf")
    t = max(float(temperature), 1e-9)
    nll = 0.0
    k = 0
    for scores, widx in zip(group_scores, winner_indices):
        s = np.asarray(scores, dtype=float)
        n = len(s)
        if n < 2 or widx < 0 or widx >= n:
            continue
        z = s / t - np.max(s / t)
        log_denom = np.log(np.sum(np.exp(z)) + 1e-30)
        log_num = z[widx]
        nll += float(-(log_num - log_denom))
        k += 1
    return nll / k if k else float("inf")


def calibrate_win_temperature(
    group_scores: list[np.ndarray],
    winner_indices: list[int],
    *,
    grid: int = 48,
    t_min: float = 0.2,
    t_max: float = 10.0,
) -> float:
    """
    Recherche 1D sur T pour minimiser la NLL du vainqueur réel sous softmax(scores/T).
    """
    if not group_scores or len(group_scores) != len(winner_indices):
        return 1.0
    ts = np.geomspace(max(t_min, 0.05), t_max, num=max(2, grid))
    best_t = float(ts[0])
    best_nll = float("inf")
    for t in ts:
        nll = mean_nll_winners(group_scores, winner_indices, float(t))
        if nll < best_nll:
            best_nll = nll
            best_t = float(t)
    return best_t


def normalize_positive_vector(v: np.ndarray) -> np.ndarray:
    """Échelle pour somme = 1 ; si somme nulle, uniforme."""
    x = np.maximum(np.asarray(v, dtype=float), 0.0)
    s = x.sum()
    if s <= 1e-15:
        n = len(x)
        return np.full(n, 1.0 / max(n, 1), dtype=float)
    return x / s
