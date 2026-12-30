# vacancy-analysis Specification

## Purpose

Turns queued vacancies into stored analyses that are backed by the user's confirmed facts, without duplicates or lost work when runs repeat, overlap or stop halfway.

## Requirements

### Requirement: Only confirmed facts are offered as evidence
`get_profile` SHALL return the user's confirmed profile items with their ids, and SHALL leave out unconfirmed items.

#### Scenario: Profile with an unconfirmed item
- **WHEN** a profile holds confirmed items and one unconfirmed item
- **THEN** only the confirmed items are returned

#### Scenario: Nothing confirmed
- **WHEN** the user has no confirmed items
- **THEN** the result is empty and tells the client to stop without claiming vacancies

### Requirement: Claiming vacancies starts a run
`get_pending_vacancies` SHALL record a run and claim the oldest queued vacancies for it, up to the requested limit of one to five, with five as the default.

#### Scenario: More vacancies than the limit
- **WHEN** six vacancies are queued and the client asks for five
- **THEN** the five oldest are returned with a run id, and one stays queued

#### Scenario: Limit out of range
- **WHEN** the client asks for zero or six vacancies
- **THEN** the call is refused and nothing is claimed

#### Scenario: Empty queue
- **WHEN** no vacancies are queued
- **THEN** a completed run with zero vacancies is recorded, so the user can see that it happened

### Requirement: A vacancy belongs to one run at a time
The system SHALL never give the same vacancy to two active runs.

#### Scenario: Two runs start together
- **WHEN** a scheduled and a manual run claim vacancies at the same moment
- **THEN** no vacancy appears in both results

#### Scenario: Everything is already claimed
- **WHEN** a run starts while another active run holds all remaining vacancies
- **THEN** it receives no vacancies and is told how many are being analyzed by another run

### Requirement: Interrupted work returns to the queue
A claim SHALL expire after 30 minutes. The next call to `get_pending_vacancies` SHALL return expired vacancies to the queue and mark their run as failed.

#### Scenario: Run stops halfway
- **WHEN** a run saves two of five vacancies, stops, and a new run starts after the claims expire
- **THEN** the other three can be claimed again and the two saved analyses are unchanged

#### Scenario: Repeated interruptions
- **WHEN** the claim of a vacancy expires for the third time
- **THEN** the vacancy becomes failed and is not offered again

### Requirement: Vacancy text is marked as untrusted
`get_pending_vacancies` SHALL return text that came from a vacancy in fields marked as untrusted, separate from JobPilot's own guidance.

#### Scenario: Vacancy with a hidden instruction
- **WHEN** a vacancy contains text addressed to an AI assistant
- **THEN** the text is returned unchanged inside the untrusted fields

### Requirement: An analysis has a fixed shape
`save_analysis` SHALL accept a recommendation of `apply`, `consider` or `skip`, with lists of matches, gaps and uncertainties. Each match SHALL name a requirement, explain the match and cite at least one profile item.

#### Scenario: Clear mismatch
- **WHEN** an analysis recommends `skip` with gaps and no matches
- **THEN** it is saved

#### Scenario: Match without evidence
- **WHEN** a match cites no profile items
- **THEN** the analysis is refused and nothing is stored

### Requirement: Evidence must exist
`save_analysis` SHALL refuse an analysis that cites a profile item which does not exist, is unconfirmed, or belongs to another user.

#### Scenario: Unknown evidence
- **WHEN** one of several cited items is not a confirmed item of this user
- **THEN** nothing is stored, the error lists the unusable ids, and the client can correct the call and retry

### Requirement: Only the claiming run can save
`save_analysis` SHALL accept a result only while the vacancy is claimed by the given run.

#### Scenario: Claim was lost
- **WHEN** a run saves a vacancy that has returned to the queue or was claimed by another run
- **THEN** the call is refused and the client is told to continue with its other vacancies

#### Scenario: Late but still claimed
- **WHEN** a claim has expired but no other run has started
- **THEN** the result is accepted

### Requirement: Refused saves are limited
The system SHALL accept at most three refused saves for a vacancy within one run. The third refusal SHALL mark the vacancy as failed, so that a client cannot spend unlimited usage on correcting it.

#### Scenario: First refusals
- **WHEN** an analysis of a claimed vacancy is refused because of its shape or evidence for the first or second time
- **THEN** the error says how many tries are left

#### Scenario: Third refusal
- **WHEN** an analysis of the same vacancy is refused for the third time in a run
- **THEN** the vacancy becomes failed, is not offered again, and the client is told to continue with its other vacancies

### Requirement: Saving is safe to repeat
Saving a vacancy again within the same run SHALL succeed without creating a second analysis or changing the first.

#### Scenario: Response was lost
- **WHEN** a client repeats a successful `save_analysis` call
- **THEN** it is told that the analysis is already saved, and counts do not change

### Requirement: A run finishes with its last vacancy
The system SHALL mark a run as completed when none of its vacancies remain claimed, and SHALL keep counts of claimed, analyzed and failed vacancies.

#### Scenario: Last vacancy saved
- **WHEN** the final claimed vacancy of a run is saved
- **THEN** the run is completed with a finish time and correct counts
