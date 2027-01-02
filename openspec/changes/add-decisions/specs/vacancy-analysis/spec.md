# Spec Delta

## MODIFIED Requirements

### Requirement: Claiming vacancies starts a run
`get_pending_vacancies` SHALL record a run and claim the oldest queued vacancies for it, up to the requested limit of one to five, with five as the default. Vacancies that the user marked as applied or not for them SHALL NOT be claimed.

#### Scenario: More vacancies than the limit
- **WHEN** six vacancies are queued and the client asks for five
- **THEN** the five oldest are returned with a run id, and one stays queued

#### Scenario: Limit out of range
- **WHEN** the client asks for zero or six vacancies
- **THEN** the call is refused and nothing is claimed

#### Scenario: Empty queue
- **WHEN** no vacancies are queued
- **THEN** a completed run with zero vacancies is recorded, so the user can see that it happened

#### Scenario: Decided before the analysis
- **WHEN** a queued vacancy is marked as not for the user
- **THEN** no run claims it, and it can be claimed again when the user takes the decision back

## ADDED Requirements

### Requirement: A new analysis replaces the old one
When a run saves an analysis for a vacancy that already has one from an earlier run, the system SHALL replace it. A vacancy SHALL never have two analyses.

#### Scenario: Analyzed again
- **WHEN** a run saves a vacancy that the user sent back for a new analysis
- **THEN** only the new analysis exists, with its run and its time

#### Scenario: New analysis fails
- **WHEN** the vacancy becomes failed during the new analysis
- **THEN** the previous analysis is unchanged
