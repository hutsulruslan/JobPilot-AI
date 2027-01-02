# Spec Delta

## ADDED Requirements

### Requirement: Calls to a source are counted in the database
The database SHALL count the calls of `search_djinni` for each search and refuse more than 5, whoever calls it, and SHALL accept the count only for the caller's own search.

#### Scenario: Foreign search
- **WHEN** a user counts a call for a search of another user
- **THEN** the database refuses it and nothing changes
