# Spec Delta

## MODIFIED Requirements

### Requirement: Privileged code stays inside the user's data
Code that writes on behalf of a user SHALL be limited by Row Level Security to that user's rows. Code that stores runs and analyses SHALL have no permission to change profile items or delete anything. Code that changes profile items SHALL have no permission to write anything else except the user's search criteria, and no permission to delete anything else.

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

### Requirement: Search data follows the same rules
The database SHALL refuse every direct insert, update and delete by a signed-in user on criteria and searches, and SHALL show them only to their owner.

#### Scenario: Direct write
- **WHEN** a user changes their criteria or a search directly through the database API
- **THEN** the database refuses it and nothing changes

#### Scenario: Another user
- **WHEN** a user reads criteria or searches
- **THEN** they receive only their own

### Requirement: Connected applications cannot change the criteria
The database SHALL refuse every change to the criteria that is made with a token issued to a connected application.

#### Scenario: Assistant rewrites the search
- **WHEN** someone uses the token of a connected assistant to change the criteria through the database API
- **THEN** the database refuses it and nothing changes

### Requirement: Added vacancies follow the rules for every caller
The database SHALL store a vacancy only if its texts, its address and the limits of a search are valid, whoever calls it. Code that adds vacancies SHALL have no permission to change analyses, facts or the criteria, or to delete anything.

#### Scenario: Call past the MCP server
- **WHEN** someone calls the function for adding directly with a text over its limit, an unsafe address or a full search
- **THEN** nothing is stored
