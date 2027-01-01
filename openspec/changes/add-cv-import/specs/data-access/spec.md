# Spec Delta

## MODIFIED Requirements

### Requirement: Connected applications cannot change facts
The database SHALL refuse every change to profile items that is made with a token issued to a connected application, whichever way it is called, except adding unconfirmed facts through the function for proposals.

#### Scenario: Assistant calls the database directly
- **WHEN** someone uses the token of a connected assistant to change, confirm or delete a fact, or to add a confirmed one, through the database API
- **THEN** the database refuses it and nothing changes

#### Scenario: Renewed token
- **WHEN** the same is tried with a token that the application has renewed
- **THEN** the database refuses it as well

#### Scenario: Reading still works
- **WHEN** a connected assistant calls `get_profile`
- **THEN** it receives the confirmed facts as before

#### Scenario: Proposal past the MCP server
- **WHEN** someone calls the function for proposals directly with a fact that breaks the rules or exceeds a limit
- **THEN** nothing is stored
