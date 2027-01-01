# Spec Delta

## MODIFIED Requirements

### Requirement: Privileged code stays inside the user's data
Code that writes on behalf of a user SHALL be limited by Row Level Security to that user's rows. Code that stores runs and analyses SHALL have no permission to change profile items or delete anything. Code that changes profile items SHALL have no permission to write or delete anything else.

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

### Requirement: Connected applications cannot change facts
The database SHALL refuse every change to profile items that is made with a token issued to a connected application, whichever way it is called.

#### Scenario: Assistant calls the database directly
- **WHEN** someone uses the token of a connected assistant to add, change, confirm or delete a fact through the database API
- **THEN** the database refuses it and nothing changes

#### Scenario: Renewed token
- **WHEN** the same is tried with a token that the application has renewed
- **THEN** the database refuses it as well

#### Scenario: Reading still works
- **WHEN** a connected assistant calls `get_profile`
- **THEN** it receives the confirmed facts as before

### Requirement: Connected applications read confirmed facts only
The database SHALL hide unconfirmed profile items from a token issued to a connected application, whichever way it reads them.

#### Scenario: Assistant reads the table directly
- **WHEN** someone uses the token of a connected assistant to read the user's facts through the database API
- **THEN** only the confirmed ones are returned

#### Scenario: Website
- **WHEN** the signed-in user opens their profile
- **THEN** they see unconfirmed facts too
