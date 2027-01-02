# Spec Delta

## MODIFIED Requirements

### Requirement: A search starts with the criteria
`start_search` SHALL record a search and return the criteria and the addresses, titles and companies of vacancies added in the last 30 days, at most the newest 200. It SHALL also return the latest 20 decisions of the user from the last 60 days, each with title, company, decision and reason. It SHALL NOT return facts from the profile.

#### Scenario: No criteria yet
- **WHEN** an assistant starts a search for a user without criteria
- **THEN** no search is recorded, and the assistant is told to stop and ask the user to fill them in

#### Scenario: Known vacancies
- **WHEN** a user already has vacancies
- **THEN** their titles, companies and addresses are returned in fields marked as untrusted

#### Scenario: Earlier decisions
- **WHEN** a user declined a vacancy with a reason and marked another as applied
- **THEN** both are returned, with titles and companies in fields marked as untrusted

#### Scenario: No decisions
- **WHEN** the user has not decided about any vacancy
- **THEN** the search starts as before

### Requirement: A vacancy is stored once
The system SHALL treat a vacancy as known when the user already has one with the same address, without regard to tracking parameters, or with the same title and company added in the last 60 days. For a vacancy that the user declined, the same title and company SHALL count without a time limit.

#### Scenario: Another tracking address
- **WHEN** the same address arrives with other `utm_` parameters
- **THEN** nothing is stored, and the answer says that the vacancy is known

#### Scenario: Two sources
- **WHEN** a second source has the same title at the same company
- **THEN** nothing is stored, and the answer says that the vacancy is known

#### Scenario: Repeated call
- **WHEN** an assistant repeats a successful call because the answer was lost
- **THEN** no second vacancy appears

#### Scenario: Calls at the same moment
- **WHEN** two calls add the same address at the same moment
- **THEN** one vacancy is stored

#### Scenario: Declined long ago
- **WHEN** an assistant adds a vacancy with the title and the company of one that the user declined 90 days ago
- **THEN** nothing is stored, and the answer says that the vacancy is known

## ADDED Requirements

### Requirement: Decisions help to choose
The guidance SHALL tell the assistant that the criteria come first, that decisions help to choose between vacancies that fit, that a single decision without a reason is no rule, and that reasons are never sent to a job source.

#### Scenario: Reason against an industry
- **WHEN** the user declined vacancies because of an industry, and a search finds a new one from it and another that fits equally well
- **THEN** the guidance leads the assistant to the other one
