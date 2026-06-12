# Manual Visual Test Harnesses

Standalone HTML pages for visually validating the JavaScript display
modules in `assets/` (dot-matrix font and tabular track display).
Open any of them directly in a browser — no server required.

- `test_dot_matrix.html` — font system validation
- `test_manual_validation.html` — SAGE figure compliance checks
- `test_vector_constraints.html` — vector constraint rendering (8 headings)

These are not collected by pytest. Automated coverage of the same
feature-generation logic lives in `tests/unit/test_feature_generation.py`.
