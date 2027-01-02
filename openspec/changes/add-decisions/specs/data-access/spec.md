# Spec Delta

## MODIFIED Requirements

### Requirement: Privileged code stays inside the user's data
Code that writes on behalf of a user SHALL be limited by Row Level Security to that user's rows. Code that stores runs and analyses SHALL have no permission to change profile items or delete anything. Code that changes profile items SHALL have no permission to write anything else except the user's search criteria, and no permission to delete anything else. Code that stores decisions SHALL have no permission to change analyses, facts, criteria, searches or runs, or to delete anything.

#### Scenario: Missing filter
- **WHEN** the writing role updates vacancies without filtering by owner
- **THEN** only rows of the current user can change

#### Scenario: Missing filter on facts
- **WHEN** the role that changes profile items updates or deletes them without filtering by owner
- **THEN** only rows of the current user are affected

#### Scenario: Signed-out visitor
- **WHEN** a visitor without a user token calls a writing function
- **THEN** the database refuses the call

## ADDED Requirements

### Requirement: Connected applications cannot decide
The database SHALL refuse every decision, every vacancy added as the user's own, and every request for a new analysis that is made with a token issued to a connected application.

#### Scenario: Assistant follows a hidden instruction
- **WHEN** someone uses the token of a connected assistant to mark a vacancy as applied or not for the user through the database API
- **THEN** the database refuses it and nothing changes

#### Scenario: Foreign vacancy
- **WHEN** a user decides about a vacancy of another user
- **THEN** the answer is the same as for an unknown vacancy, and nothing changes

#### Scenario: Call past the site
- **WHEN** someone calls the functions directly with an unknown decision, a text over its limit or an unsafe address
- **THEN** nothing is stored
