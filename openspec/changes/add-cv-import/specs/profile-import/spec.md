# Spec Delta

## Purpose

Lets a user's own assistant turn a CV into proposed facts, while only the user decides which of them are true.

## ADDED Requirements

### Requirement: Proposed facts are never evidence
A fact proposed by an assistant SHALL be stored as unconfirmed, and SHALL NOT be returned to assistants or accepted as evidence until the user confirms it on the website.

#### Scenario: Import, then a run
- **WHEN** an assistant proposes facts and an analysis run starts before the user confirmed any
- **THEN** the run sees none of them, and an analysis that cites one is refused

#### Scenario: Call that claims confirmation
- **WHEN** a proposal contains a field that says the fact is confirmed
- **THEN** the call is refused and nothing is stored

### Requirement: Facts are proposed in groups
The tool SHALL accept 1 to 30 facts in one call, with the same rules for kind, texts and periods as the website. It SHALL store all of them or none.

#### Scenario: One wrong fact
- **WHEN** one of ten proposed facts has no title
- **THEN** nothing is stored, and the error names the fact by its position and what to correct

#### Scenario: Several calls
- **WHEN** a CV holds more than 30 facts
- **THEN** the assistant can send the others in another call

### Requirement: Repeating an import adds nothing twice
A proposed fact with the same kind, title and period as an existing one, confirmed or not, SHALL be left out, without regard to capital letters. The answer SHALL say how many were added and how many were left out.

#### Scenario: Response was lost
- **WHEN** an assistant repeats the same call
- **THEN** no fact is added, and the answer says that they are already there

#### Scenario: Existing fact
- **WHEN** a proposal repeats a confirmed fact with other details
- **THEN** the confirmed fact stays as it is

### Requirement: Waiting proposals are limited
The system SHALL refuse proposals that would leave more than 50 unconfirmed facts or more than 100 facts in total. Calls that arrive at the same moment MAY exceed the limits together.

#### Scenario: Limit reached
- **WHEN** a call would exceed a limit
- **THEN** nothing is stored, and the assistant is told to stop and ask the user to review the waiting facts

### Requirement: The user can discard all proposals
The profile page SHALL offer to delete all unconfirmed facts at once, after a separate step that says how many there are and that deletion is final.

#### Scenario: Bad import
- **WHEN** a user with confirmed and unconfirmed facts discards all unconfirmed ones
- **THEN** only the confirmed ones remain

#### Scenario: More arrived in between
- **WHEN** an assistant adds proposals after the page was loaded and the user then discards what the page showed
- **THEN** the new ones stay

### Requirement: The user learns how to import
The profile page SHALL explain that a connected assistant can propose facts from a CV, that the file goes to the user's assistant and not to JobPilot, and that nothing counts before it is confirmed.

#### Scenario: Empty profile
- **WHEN** a user without facts opens the profile
- **THEN** importing a CV is offered beside adding a fact by hand
