# data-access Specification

## Purpose

Keeps JobPilot's rules true for a user who skips the UI and the MCP tools and calls the database API with their own access token.

## Requirements

### Requirement: No direct writes
The database SHALL refuse every direct insert, update and delete by a signed-in user on profile items, vacancies, runs and analyses, including the user's own rows.

#### Scenario: Invented analysis
- **WHEN** a user inserts an analysis for their own vacancy through the database API
- **THEN** the database refuses it and nothing is stored

#### Scenario: Changed state
- **WHEN** a user changes the status or attempts of their own vacancy or run through the database API
- **THEN** the database refuses it and nothing changes

### Requirement: Privileged code stays inside the user's data
Code that writes on behalf of a user SHALL be limited by Row Level Security to that user's rows, and SHALL have no permission to change profile items or delete anything.

#### Scenario: Missing filter
- **WHEN** the writing role updates vacancies without filtering by owner
- **THEN** only rows of the current user can change

#### Scenario: Signed-out visitor
- **WHEN** a visitor without a user token calls a writing function
- **THEN** the database refuses the call

### Requirement: Every stored analysis is valid
The database SHALL store an analysis only if its shape, text lengths, list sizes and evidence follow the same rules as `save_analysis`, whoever calls it.

#### Scenario: Match without evidence
- **WHEN** a user calls the saving function directly with a match that cites no profile item
- **THEN** nothing is stored

#### Scenario: Oversized or unknown content
- **WHEN** a direct call contains a text or list over its limit, or a field that is not part of an analysis
- **THEN** nothing is stored

### Requirement: Runs are limited
The system SHALL refuse a new run when the user already started 20 runs in the last 24 hours. Calls that arrive at the same moment MAY exceed the limit together, but no run SHALL start after that.

#### Scenario: Limit reached
- **WHEN** a user who started 20 runs in the last 24 hours starts another one
- **THEN** no run is recorded, no vacancy is claimed, and the client is told to stop and when to try again

#### Scenario: Current work is unaffected
- **WHEN** the limit is reached while a run still holds vacancies
- **THEN** that run can save its results
