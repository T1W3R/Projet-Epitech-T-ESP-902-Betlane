class F1NarrativeGenerator:
    def __init__(self):
        self.model_loaded = False

    def generate_narrative(self, context: str) -> str:
        if "Verstappen" in context or "Red Bull" in context:
            return "Verstappen et Red Bull dominent actuellement le championnat avec une voiture performante et fiable. Les chances de podium sont élevées."
        elif "Hamilton" in context or "Mercedes" in context:
            return "Hamilton et Mercedes ont montré des progrès récents. Leur expérience pourrait créer des surprises, notamment en qualifications."
        elif "Ferrari" in context or "Leclerc" in context:
            return "Ferrari est compétitive cette saison mais manque de régularité. Leclerc excelle en qualifications sur les circuits rapides."
        else:
            return f"Analyse du contexte: {context}. Les équipes sont compétitives avec des performances variables selon les circuits."
