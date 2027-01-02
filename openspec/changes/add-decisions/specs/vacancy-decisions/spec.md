# Spec Delta

## Purpose

Lets the user answer what their assistant found: decide about a vacancy, add one, or ask for a new analysis.

## ADDED Requirements

### Requirement: The user decides about a vacancy
The user SHALL be able to mark each of their vacancies as applied, later or not for me, to change this, and to take it back. The decision SHALL NOT change the recommendation of the assistant, and JobPilot SHALL NOT send anything to an employer or a platform.

#### Scenario: First decision
- **WHEN** a user marks a vacancy as applied
- **THEN** the page shows the decision and its date, and the recommendation stays as it was

#### Scenario: Against the recommendation
- **WHEN** a user marks a vacancy as applied that the assistant would skip
- **THEN** it is stored, and both are visible

#### Scenario: Taken back
- **WHEN** a user takes a decision back
- **THEN** the vacancy needs a decision again, and the reason is removed

#### Scenario: Saving fails
- **WHEN** the decision cannot be stored
- **THEN** the page says so and still shows the previous state

### Requirement: A reason is optional
The user SHALL be able to add a reason of at most 300 characters when a vacancy is not for them, and the page SHALL say that their assistant reads it.

#### Scenario: Without a reason
- **WHEN** a user declines a vacancy and gives no reason
- **THEN** the decision is stored

#### Scenario: Reason too long
- **WHEN** the reason is longer than the limit
- **THEN** nothing is stored, and the message stands at the field

### Requirement: The user can add a vacancy
The user SHALL be able to add a vacancy with a title and its text, and optionally a company, a place, a pay and an `https` address. JobPilot SHALL NOT open the address. The vacancy SHALL wait for an analysis, and the system SHALL accept at most 50 such vacancies within 24 hours.

#### Scenario: Vacancy from a platform without a connection
- **WHEN** a user pastes the title and the text of a vacancy
- **THEN** it is stored as queued, and the next analysis run can claim it

#### Scenario: Already known
- **WHEN** the address, or the title and the company, belong to a vacancy that counts as known
- **THEN** nothing is stored, and the page links the existing one

#### Scenario: Invalid input
- **WHEN** the title or the text is missing, a text is too long, or the address is not a safe `https` address
- **THEN** nothing is stored, the message stands at the field, and everything typed stays

### Requirement: The user can ask for a new analysis
The user SHALL be able to ask for a new analysis of a vacancy that is analyzed or failed. The previous analysis SHALL stay visible until a new one is saved.

#### Scenario: Facts have changed
- **WHEN** a user changes a fact and asks for a new analysis
- **THEN** the page shows the old analysis, says that a new one is planned, and the next run can claim the vacancy

#### Scenario: Asked twice
- **WHEN** a user asks again while the vacancy already waits
- **THEN** nothing changes

#### Scenario: Being analyzed
- **WHEN** a run is analyzing the vacancy at this moment
- **THEN** the page says so instead of offering a new analysis

#### Scenario: Applied or not for me
- **WHEN** the vacancy is marked as applied or not for me
- **THEN** a new analysis is not offered
