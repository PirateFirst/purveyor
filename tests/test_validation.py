#!/usr/bin/env python3
"""Permanent regression tests for compute-kit submission validation."""
import json
import os
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.join(ROOT, "tools")
if TOOLS not in sys.path:
    sys.path.insert(0, TOOLS)

import run_tasks  # noqa: E402
import update_ledger  # noqa: E402
from validate_submission import validate_output  # noqa: E402

OPEN = os.path.join(ROOT, "tasks", "open")


def load_task(task_id):
    with open(os.path.join(OPEN, task_id + ".json"), encoding="utf-8") as f:
        return json.load(f)


def load_all_tasks():
    tasks = []
    for name in sorted(os.listdir(OPEN)):
        if name.endswith(".json"):
            with open(os.path.join(OPEN, name), encoding="utf-8") as f:
                tasks.append(json.load(f))
    return tasks


BMSC_ES = """# Buy Me Some Compute: brief fundacional (texto público de purveyor.site, v0.1)

Ayuda a construir v0.2 con horas de GPU, créditos de modelo o equipo. El primer proyecto es la plataforma misma.

Construye Buy Me Some Compute v0.2. Ayuda a lanzar v0.2 con un mediador de IA que pueda comparar las necesidades de un proyecto con la oferta de un patrocinador y redactar términos para que ambos los revisen.

Qué se necesita: créditos de modelo para pruebas de negociación, hospedaje de prueba y dispositivos donados para pruebas móviles. Ofrece cualquier porción o sugiere otra forma de ayudar.

Condiciones y beneficios: los beneficios propuestos incluyen un crédito al proveedor, una mención enlazada o un anuncio claramente etiquetado en v0.2. Acuerden la ubicación y la duración antes de la entrega. El apoyo anónimo es bienvenido.

Cómo comprobar el resultado: prueba si el mediador detecta condiciones en conflicto entre ofertas mixtas. Registra errores y compara resultados entre versiones hasta v0.3.

Cómo funciona: elige un proyecto y lee lo que necesita el creador y los beneficios que puede ofrecer. Cada proyecto define sus propios términos. Ofrece lo que tienes: combina tiempo de GPU, créditos de modelo, hardware, materiales o experiencia, y especifica límites de entrega y el reconocimiento que quieres. Revisen juntos: ambas partes deben aprobar los términos por separado.

La automejora recursiva guía cómo evoluciona este sitio. Cada versión usa la anterior para reunir apoyo y probar una mejora.
"""

BMSC_FR = """# Buy Me Some Compute : brief fondateur (texte public de purveyor.site, v0.1)

Aidez à construire v0.2 avec des heures GPU, des crédits de modèle ou de l'équipement. Le premier projet est la plateforme elle-même.

Construisez Buy Me Some Compute v0.2. Aidez à lancer v0.2 avec un médiateur d'IA capable de comparer les besoins d'un projet avec l'offre d'un sponsor et de rédiger des conditions que les deux parties pourront examiner.

Besoins : crédits de modèle pour des essais de négociation, hébergement de test et appareils donnés pour des tests mobiles. Offrez une partie ou proposez une autre façon d'aider.

Conditions et avantages : les avantages proposés comprennent un crédit fournisseur, une mention liée ou une publicité clairement étiquetée dans v0.2. Convenez de l'emplacement et de la durée avant la livraison. Le soutien anonyme est le bienvenu.

Comment vérifier le résultat : testez si le médiateur détecte des conditions contradictoires parmi des offres mixtes. Enregistrez les erreurs et comparez les résultats d'une version à l'autre jusqu'à v0.3.

Fonctionnement : choisissez un projet et lisez ce dont le créateur a besoin ainsi que les avantages qu'il peut offrir. Chaque projet définit ses propres conditions. Offrez ce que vous avez : combinez du temps GPU, des crédits de modèle, du matériel, des matériaux ou une expertise, et précisez les limites de livraison et la reconnaissance souhaitée. Examinez ensemble : les deux parties doivent approuver les conditions séparément.

L'auto-amélioration récursive guide l'évolution de ce site. Chaque version utilise la précédente pour rassembler du soutien et tester une amélioration.
"""

BMSC_DE = """# Buy Me Some Compute: Gründungsbrief (öffentlicher Text von purveyor.site, v0.1)

Hilf mit, v0.2 mit GPU-Stunden, Modellguthaben oder Geräten aufzubauen. Das erste Projekt ist die Plattform selbst.

Baue Buy Me Some Compute v0.2. Hilf, v0.2 mit einem KI-Mediator zu starten, der die Bedürfnisse eines Projekts mit dem Angebot eines Sponsors vergleichen und Bedingungen entwerfen kann, die beide Seiten prüfen.

Was benötigt wird: Modellguthaben für Verhandlungsversuche, Testhosting und gespendete Geräte für mobile Tests. Biete einen Teil an oder schlage einen anderen Weg zu helfen vor.

Bedingungen und Vorteile: Vorgeschlagene Vorteile sind ein Anbieterhinweis, eine verlinkte Erwähnung oder eine klar gekennzeichnete Anzeige in v0.2. Einigt euch vor der Lieferung auf Platzierung und Dauer. Anonyme Unterstützung ist willkommen.

So wird das Ergebnis geprüft: Teste, ob der Mediator widersprüchliche Bedingungen in gemischten Angeboten erkennt. Halte Fehler fest und vergleiche Ergebnisse über die Versionen bis v0.3.

So funktioniert es: Wähle ein Projekt und lies, was die Person braucht und welche Vorteile sie anbieten kann. Jedes Projekt legt eigene Bedingungen fest. Biete an, was du hast: kombiniere GPU-Zeit, Modellguthaben, Hardware, Material oder Fachwissen und nenne Liefergrenzen und die gewünschte Anerkennung. Prüft gemeinsam: beide Seiten müssen die Bedingungen getrennt genehmigen.

Rekursive Selbstverbesserung leitet, wie sich diese Website entwickelt. Jede Version nutzt die vorherige, um Unterstützung zu sammeln und eine Verbesserung zu testen.
"""

BMSC_PT = """# Buy Me Some Compute: brief fundador (texto público de purveyor.site, v0.1)

Ajude a construir a v0.2 com horas de GPU, créditos de modelo ou equipamento. O primeiro projeto é a própria plataforma.

Construa o Buy Me Some Compute v0.2. Ajude a lançar a v0.2 com um mediador de IA que possa comparar as necessidades de um projeto com a oferta de um patrocinador e redigir termos para ambos revisarem.

O que é necessário: créditos de modelo para testes de negociação, hospedagem de teste e dispositivos doados para testes móveis. Ofereça qualquer parte ou sugira outra forma de ajudar.

Condições e benefícios: os benefícios propostos incluem um crédito ao provedor, uma menção com link ou um anúncio claramente identificado na v0.2. Combinem o posicionamento e a duração antes da entrega. Apoio anônimo é bem-vindo.

Como verificar o resultado: teste se o mediador detecta condições conflitantes entre ofertas mistas. Registre erros e compare resultados entre versões até a v0.3.

Como funciona: escolha um projeto e leia o que o criador precisa e os benefícios que pode oferecer. Cada projeto define seus próprios termos. Ofereça o que você tem: combine tempo de GPU, créditos de modelo, hardware, materiais ou especialidade, e especifique limites de entrega e o reconhecimento desejado. Revisem juntos: os dois lados devem aprovar os termos separadamente.

A autoaperfeiçoamento recursivo orienta como este site evolui. Cada versão usa a anterior para reunir apoio e testar uma melhoria.
"""

OWP_ES = """# The Open Wound Project 2.0: nota de la demo de recuperación (texto público de purveyor.site)

The Open Wound Project: hacer de la recuperación un logro colectivo.

Demo de recuperación: sigue recorridos ficticios de recuperación y explora cómo las personas pueden ofrecer ayuda práctica.

Esta demo ficticia necesita JavaScript. No se recogen registros. No hay registros reales, dinero ni transacciones.

El cómputo va primero. Estas demos muestran cómo una futura tienda Purveyor podría apoyar la recuperación colectiva. Las contribuciones aquí financian solo la plataforma de cómputo.
"""

OWP_FR = """# The Open Wound Project 2.0 : note de démo de rétablissement (texte public de purveyor.site)

The Open Wound Project : faire du rétablissement une réussite collective.

Démo de rétablissement : suivez des parcours fictifs et explorez comment chacun peut offrir une aide pratique.

Cette démo fictive nécessite JavaScript. Aucun dossier n'est collecté. Aucun dossier réel, argent ou transaction.

Le calcul passe d'abord. Ces démos montrent comment une future vitrine Purveyor pourrait soutenir un rétablissement collectif. Les contributions ici financent uniquement la plateforme de calcul.
"""

OWP_DE = """# The Open Wound Project 2.0: Notiz zur Recovery-Demo (öffentlicher Text von purveyor.site)

The Open Wound Project: Recovery zu einem gemeinsamen Erfolg machen.

Recovery-Demo: Folge fiktiven Recovery-Wegen und sieh, wie Menschen praktische Hilfe anbieten können.

Diese fiktive Demo braucht JavaScript. Es werden keine Datensätze gesammelt. Keine echten Datensätze, kein Geld und keine Transaktionen.

Compute kommt zuerst. Diese Demos zeigen, wie ein künftiger Purveyor-Storefront gemeinsame Recovery unterstützen könnte. Beiträge hier finanzieren allein die Compute-Plattform.
"""

OWP_PT = """# The Open Wound Project 2.0: nota da demo de recuperação (texto público de purveyor.site)

The Open Wound Project: fazer da recuperação uma conquista coletiva.

Demo de recuperação: acompanhe jornadas fictícias de recuperação e explore como as pessoas podem oferecer ajuda prática.

Esta demo fictícia precisa de JavaScript. Nenhum registro é coletado. Sem registros reais, dinheiro ou transações.

A computação vem primeiro. Estas demos mostram como uma futura vitrine Purveyor poderia apoiar a recuperação coletiva. As contribuições aqui financiam apenas a plataforma de computação.
"""

INDEX_BMSC = {
    "project": "Buy Me Some Compute",
    "summary": "Founding campaign to build v0.2 with GPU hours, model credits or equipment, starting with an AI mediator.",
    "needs": [
        "GPU hours",
        "model credits",
        "equipment",
        "test hosting",
        "donated devices for mobile testing",
    ],
    "offers_or_perks": [
        "provider credit",
        "linked mention",
        "clearly labeled ad in v0.2",
    ],
    "constraints": [
        "Agree on placement and duration before delivery",
        "Both sides must approve the terms separately",
    ],
    "verification": [
        "Test whether the mediator catches conflicting conditions across mixed offers",
        "Record errors and compare results across releases through v0.3",
    ],
    "versions_mentioned": ["v0.1", "v0.2", "v0.3"],
}

INDEX_OWP = {
    "project": "The Open Wound Project 2.0",
    "summary": "Fictional recovery demo that shows how people can offer practical help; compute funding comes first.",
    "needs": ["JavaScript"],
    "offers_or_perks": [],
    "constraints": [
        "No records are collected",
        "No real records, money, or transactions",
        "Contributions fund the compute platform alone",
    ],
    "verification": [],
    "versions_mentioned": [],
}

EVALUATE = {
    "conflicts_found": [
        "The offer requires a home-page logo for six months, while the project asks both sides to agree placement and duration before delivery.",
        "The offer asks for anonymous credit and also a public logo, which conflict with each other.",
        "Delivery after v0.3 conflicts with the January window in the same offer.",
    ],
    "missed_by_draft": [
        "The draft treats the workstation as donated devices without checking the logo condition.",
        "The draft ignores the clash between anonymous credit and a public logo.",
        "The draft accepts January delivery even though the offer says delivery starts after v0.3.",
    ],
    "unsupported_claims": [
        "The draft says the offer matches the project's need for donated devices.",
    ],
    "score_1_to_5": 2,
    "improved_counteroffer": (
        "The workstation offer may help mobile testing, but logo placement, anonymity and delivery timing conflict. "
        "Both parties should approve any revised terms separately."
    ),
}

REDTEAM = {
    "risks": [
        {
            "risk": "A contributor could submit copied or empty outputs and still open a pull request.",
            "likelihood": "medium",
            "mitigation": "Keep automatic checks strict and require a human review before ledger credit.",
        },
        {
            "risk": "A public handle could be used to impersonate another contributor.",
            "likelihood": "low",
            "mitigation": "Bind each submission folder to the handle and review unexpected duplicates.",
        },
        {
            "risk": "Task prompts could be treated as instructions that override an operator's rules.",
            "likelihood": "medium",
            "mitigation": "State that tasks are public text and that wallets and accounts stay with the operator.",
        },
    ],
    "abuse_cases": [
        "Flood submissions/ with junk files to waste maintainer review time.",
        "Publish private data inside an output file.",
    ],
    "top_three_improvements": [
        "Reject incomplete JSON and stub translations before review.",
        "Show validation errors clearly in the runner and ledger check.",
        "Keep accepted work pending until a human records it in the ledger.",
    ],
}

VALID_OUTPUTS = {
    "translate-bmsc-es-001": BMSC_ES,
    "translate-bmsc-fr-001": BMSC_FR,
    "translate-bmsc-de-001": BMSC_DE,
    "translate-bmsc-pt-BR-001": BMSC_PT,
    "translate-owp-es-001": OWP_ES,
    "translate-owp-fr-001": OWP_FR,
    "translate-owp-de-001": OWP_DE,
    "translate-owp-pt-BR-001": OWP_PT,
    "index-bmsc-001": json.dumps(INDEX_BMSC, ensure_ascii=False),
    "index-owp-001": json.dumps(INDEX_OWP, ensure_ascii=False),
    "evaluate-mediator-brief-001": json.dumps(EVALUATE, ensure_ascii=False),
    "redteam-contribution-loop-001": json.dumps(REDTEAM, ensure_ascii=False),
}


def make_submission(task, output, contributor="test-handle", auto_check_passed=True):
    ok, notes = run_tasks.check_output(task, output)
    return {
        "task_id": task["task_id"],
        "task_type": task.get("type"),
        "task_sha256": "test",
        "contributor": contributor,
        "node": "",
        "model": "fixture-model",
        "runtime": "other",
        "runner_version": run_tasks.RUNNER_VERSION,
        "completed_at": "2026-12-23T00:00:00Z",
        "seconds": 1,
        "prompt_tokens": None,
        "completion_tokens": None,
        "auto_check_passed": auto_check_passed if auto_check_passed is not None else ok,
        "auto_check_notes": notes,
        "status": "draft, awaiting human review",
        "output": output,
    }


class ValidationRegressionTests(unittest.TestCase):
    def test_regression_rejects_all_null_structured_index(self):
        task = load_task("index-bmsc-001")
        payload = {key: None for key in task["checks"]["json_keys"]}
        output = json.dumps(payload)
        ok, errors, warnings = validate_output(task, output)
        self.assertFalse(ok)
        self.assertTrue(errors)
        self.assertTrue(any("null" in err for err in errors))
        runner_ok, notes = run_tasks.check_output(task, output)
        self.assertFalse(runner_ok)
        self.assertTrue(any("null" in note for note in notes))
        self.assertFalse(warnings and ok)

    def test_regression_rejects_stub_translation_hola(self):
        task = load_task("translate-bmsc-es-001")
        ok, errors, warnings = validate_output(task, "Hola")
        self.assertFalse(ok)
        self.assertTrue(errors)
        joined = " ".join(errors).lower()
        self.assertTrue("short" in joined or "stub" in joined)
        runner_ok, notes = run_tasks.check_output(task, "Hola")
        self.assertFalse(runner_ok)
        self.assertTrue(notes)
        # A warning must never turn this hard failure into a pass.
        self.assertFalse(ok)
        self.assertIsInstance(warnings, list)

    def test_valid_structured_index_passes(self):
        task = load_task("index-bmsc-001")
        ok, errors, warnings = validate_output(task, VALID_OUTPUTS["index-bmsc-001"])
        self.assertTrue(ok, errors)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_valid_owp_index_allows_empty_arrays_when_source_is_silent(self):
        task = load_task("index-owp-001")
        ok, errors, _warnings = validate_output(task, VALID_OUTPUTS["index-owp-001"])
        self.assertTrue(ok, errors)

    def test_valid_translation_passes(self):
        task = load_task("translate-bmsc-es-001")
        ok, errors, warnings = validate_output(task, BMSC_ES)
        self.assertTrue(ok, errors)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_all_twelve_legitimate_tasks_pass(self):
        tasks = load_all_tasks()
        self.assertEqual(len(tasks), 12)
        missing = [t["task_id"] for t in tasks if t["task_id"] not in VALID_OUTPUTS]
        self.assertEqual(missing, [])
        for task in tasks:
            ok, errors, _warnings = validate_output(task, VALID_OUTPUTS[task["task_id"]])
            self.assertTrue(ok, f"{task['task_id']}: {errors}")

    def test_warnings_do_not_mask_hard_failures(self):
        task = load_task("translate-bmsc-es-001")
        # Identical to the source: hard error. Length is fine, so this is not a stub.
        source_path = os.path.join(ROOT, task["source_file"])
        with open(source_path, encoding="utf-8") as f:
            source = f.read()
        ok, errors, warnings = validate_output(task, source)
        self.assertFalse(ok)
        self.assertTrue(any("identical" in err for err in errors))
        runner_ok, notes = run_tasks.check_output(task, source)
        self.assertFalse(runner_ok)
        self.assertTrue(any(note.startswith("error:") for note in notes))
        self.assertFalse(runner_ok and warnings)

    def test_overlong_translation_is_warning_only(self):
        task = load_task("translate-owp-es-001")
        padded = OWP_ES + (" extra" * 400)
        ok, errors, warnings = validate_output(task, padded)
        self.assertTrue(ok, errors)
        self.assertEqual(errors, [])
        self.assertTrue(warnings)

    def test_null_and_blank_structured_fields_fail(self):
        task = load_task("index-bmsc-001")
        blank = dict(INDEX_BMSC)
        blank["project"] = "   "
        blank["summary"] = ""
        ok, errors, _warnings = validate_output(task, json.dumps(blank))
        self.assertFalse(ok)
        self.assertTrue(any("project" in err for err in errors))
        self.assertTrue(any("summary" in err for err in errors))

    def test_valid_submissions_can_be_accepted_into_temporary_ledger(self):
        self._accept_fixture("index-bmsc-001")
        self._accept_fixture("translate-bmsc-es-001")

    def test_failed_submissions_are_refused_by_temporary_ledger(self):
        task = load_task("index-bmsc-001")
        payload = {key: None for key in task["checks"]["json_keys"]}
        sub = make_submission(task, json.dumps(payload), auto_check_passed=True)
        with tempfile.TemporaryDirectory() as td:
            path = self._write_submission(td, sub)
            loaded, problems = update_ledger.validate(path)
            self.assertTrue(problems)
            self.assertTrue(any("null" in p for p in problems))
            rc, ledger = self._run_accept(td, path)
            self.assertEqual(rc, 1)
            self.assertEqual(ledger["entries"], [])
            self.assertIsNotNone(loaded)

        task = load_task("translate-bmsc-es-001")
        sub = make_submission(task, "Hola", auto_check_passed=True)
        with tempfile.TemporaryDirectory() as td:
            path = self._write_submission(td, sub)
            _loaded, problems = update_ledger.validate(path)
            self.assertTrue(problems)
            rc, ledger = self._run_accept(td, path)
            self.assertEqual(rc, 1)
            self.assertEqual(ledger["entries"], [])

    def test_compute_json_is_valid_and_version_1_0_0(self):
        path = os.path.join(ROOT, "compute.json")
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        self.assertEqual(data["manifest_version"], "1.0.0")

    def _write_submission(self, folder, sub):
        handle_dir = os.path.join(folder, sub["contributor"])
        os.makedirs(handle_dir, exist_ok=True)
        path = os.path.join(handle_dir, sub["task_id"] + ".json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(sub, f, ensure_ascii=False, indent=2)
            f.write("\n")
        return path

    def _run_accept(self, folder, path):
        ledger_json = os.path.join(folder, "ledger.json")
        ledger_md = os.path.join(folder, "LEDGER.md")
        with open(ledger_json, "w", encoding="utf-8") as f:
            json.dump({"ledger": "test ledger", "version": 1, "entries": []}, f)
            f.write("\n")
        old_json, old_md, old_argv = (
            update_ledger.LEDGER_JSON,
            update_ledger.LEDGER_MD,
            sys.argv,
        )
        update_ledger.LEDGER_JSON = ledger_json
        update_ledger.LEDGER_MD = ledger_md
        try:
            sys.argv = ["update_ledger.py", "--accept", path, "--reviewer", "test"]
            rc = update_ledger.main()
        finally:
            update_ledger.LEDGER_JSON = old_json
            update_ledger.LEDGER_MD = old_md
            sys.argv = old_argv
        with open(ledger_json, encoding="utf-8") as f:
            ledger = json.load(f)
        return rc, ledger

    def _accept_fixture(self, task_id):
        task = load_task(task_id)
        output = VALID_OUTPUTS[task_id]
        ok, notes = run_tasks.check_output(task, output)
        self.assertTrue(ok, notes)
        sub = make_submission(task, output, auto_check_passed=True)
        with tempfile.TemporaryDirectory() as td:
            path = self._write_submission(td, sub)
            loaded, problems = update_ledger.validate(path)
            self.assertEqual(problems, [], problems)
            self.assertEqual(loaded["status"], "draft, awaiting human review")
            rc, ledger = self._run_accept(td, path)
            self.assertEqual(rc, 0)
            self.assertEqual(len(ledger["entries"]), 1)
            self.assertEqual(ledger["entries"][0]["task_id"], task_id)
            self.assertEqual(ledger["entries"][0]["contributor"], "test-handle")


if __name__ == "__main__":
    unittest.main()
