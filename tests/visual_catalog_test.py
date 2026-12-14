import importlib.util
from pathlib import Path
import unittest


spec = importlib.util.spec_from_file_location(
    "visual_importer", Path(__file__).resolve().parents[1] / "scripts/discover-visual-cases.py"
)
visual = importlib.util.module_from_spec(spec)
spec.loader.exec_module(visual)


class VisualCatalogTest(unittest.TestCase):
    def test_rejects_known_veterinary_articles_before_fetch(self):
        for pmcid in ("PMC13830499", "PMC13796611"):
            self.assertEqual(visual.load_case({
                "pmcid": pmcid, "firstPublicationDate": "2026-12-04",
                "authorString": "Example A.", "title": "Imaging case report",
            }), [])

    def test_filters_animal_subjects_but_not_canine_teeth(self):
        self.assertTrue(visual.is_veterinary("PMC1", "Ultrasonography of the prostate in a neutered dog"))
        self.assertTrue(visual.is_veterinary("PMC2", "Thoracic radiographs of a cat with cystic thymoma"))
        self.assertFalse(visual.is_veterinary("PMC3", "CT of an impacted maxillary canine tooth"))

    def test_reviewed_caption_persists_on_regeneration(self):
        item = {"id": "PMC13850728-rm", "caption": visual.REVIEWED_MRI_CAPTION}
        visual.review_item(item)
        self.assertIn("ponte direita", item["translation"]["caption"])
        self.assertTrue(item["translation"]["title"])
        item["translation"]["title"] = "Título existente"
        visual.review_item(item)
        self.assertEqual(item["translation"]["title"], "Título existente")
        changed = {"id": item["id"], "caption": "A different figure"}
        visual.review_item(changed)
        self.assertNotIn("translation", changed)


if __name__ == "__main__":
    unittest.main()
