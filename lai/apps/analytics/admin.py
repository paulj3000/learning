"""Django Admin for the Learning Analytics Engine (ADR-095, LAE-00).

Analytics models (SubjectSnapshot, LearningHistoryEntry, LearningRecommendation) are
child-owned records. Per ADR-039 / LAI-CHILD-001, child-owned gameplay rows must not
appear in Django Admin. Access to individual child progress is available through the
parent dashboard only.
"""
