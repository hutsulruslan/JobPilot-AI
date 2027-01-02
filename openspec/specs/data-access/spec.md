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

### Requirement: Calls to a source are counted in the database
The database SHALL count the calls of `search_djinni` for each search and refuse more than 5, whoever calls it, and SHALL accept the count only for the caller's own search.

#### Scenario: Foreign search
- **WHEN** a user counts a call for a search of another user
- **THEN** the database refuses it and nothing changes
