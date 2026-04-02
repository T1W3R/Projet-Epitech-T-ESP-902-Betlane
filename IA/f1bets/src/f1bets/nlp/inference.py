from transformers import AutoModelForCausalLM, AutoTokenizer
from typing import Optional
import torch
import logging

logger = logging.getLogger(__name__)


class F1NarrativeGenerator:
    def __init__(self, model_path: Optional[str] = None):
        self.model_path = model_path or "mistralai/Mistral-7B-v0.1"
        self.model = None
        self.tokenizer = None

    def load_model(self):
        if self.model is None:
            logger.info(f"Loading model from {self.model_path}")
            try:
                self.tokenizer = AutoTokenizer.from_pretrained(self.model_path)
                self.model = AutoModelForCausalLM.from_pretrained(
                    self.model_path,
                    torch_dtype=torch.float16,
                    device_map="auto"
                )
                logger.info("Model loaded successfully")
            except Exception as e:
                logger.error(f"Failed to load model: {e}")
                raise

    def generate_narrative(self, context: str, max_length: int = 512) -> str:
        if self.model is None:
            self.load_model()

        prompt = f"""Analyse F1: {context}

Analyse:"""

        try:
            inputs = self.tokenizer(prompt, return_tensors="pt")
            inputs = {k: v.to(self.model.device) for k, v in inputs.items()}

            with torch.no_grad():
                outputs = self.model.generate(
                    **inputs,
                    max_length=max_length,
                    temperature=0.7,
                    do_sample=True,
                    pad_token_id=self.tokenizer.eos_token_id
                )

            generated_text = self.tokenizer.decode(
                outputs[0], skip_special_tokens=True)
            narrative = generated_text.split("Analyse:")[-1].strip()

            return narrative
        except Exception as e:
            logger.error(f"Generation failed: {e}")
            return "Analysis not available"

    def analyze_race(self, season: int, round_: int, predictions: dict) -> str:
        context = f"GP {season} Round {round_}. "
        context += f"Top predictions: {predictions.get('top3', [])}."

        return self.generate_narrative(context)

    def generate_race_brief(self, predictions: dict) -> str:
        from f1bets.nlp.inference_simple import F1NarrativeGenerator as SimpleNarrative

        return SimpleNarrative().generate_race_brief(predictions)


def run() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--context", type=str, required=True)
    parser.add_argument("--model", type=str, default=None)
    args = parser.parse_args()

    generator = F1NarrativeGenerator(args.model)
    narrative = generator.generate_narrative(args.context)
    print(narrative)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run()
