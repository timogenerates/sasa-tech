# Architecture

- SASA stat scores are authoritative only when computed by `src/lib/sasa-assessment.ts` from user-authored history and calibrated snapshots; model output may provide presentation prose but never authoritative scores, preventing random self-assessments and cross-chat drift.
