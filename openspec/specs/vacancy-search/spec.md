# vacancy-search Specification

## Purpose

Lets a user's own assistant find new vacancies that fit what the user is looking for, and add them without duplicates.

## Requirements

### Requirement: The user says what they are looking for
The user SHALL be able to save criteria with 1 to 5 roles and, optionally, work formats (remote, hybrid, on site), the place they can work from, the pay they expect and what to avoid. Each text SHALL have a limit, and there SHALL be one set of criteria per user.

#### Scenario: First criteria
- **WHEN** a user saves two roles and "remote"
- **THEN** the next search uses them

#### Scenario: No role
- **WHEN** a user saves criteria without a role
- **THEN** nothing is stored, and the message stands at the field

### Requirement: A search starts with the criteria
`start_search` SHALL record a search and return the criteria and the addresses, titles and companies of vacancies added in the last 30 days, at most the newest 200. It SHALL NOT return facts from the profile.

#### Scenario: No criteria yet
- **WHEN** an assistant starts a search for a user without criteria
- **THEN** no search is recorded, and the assistant is told to stop and ask the user to fill them in

#### Scenario: Known vacancies
- **WHEN** a user already has vacancies
- **THEN** their titles, companies and addresses are returned in fields marked as untrusted

### Requirement: An assistant can add a vacancy
`add_vacancy` SHALL store a title, a company, the full text and a web address for the given search, and the vacancy SHALL wait for an analysis. The source SHALL be the host of the address, not a name that the assistant chooses.

#### Scenario: New vacancy
- **WHEN** an assistant adds a vacancy that is not known
- **THEN** it is stored as queued, and the next analysis run can claim it

#### Scenario: Unsafe address
- **WHEN** the address is missing, is not `https`, or contains a user name or password
- **THEN** nothing is stored, and the error says what to correct

#### Scenario: Foreign or old search
- **WHEN** the search id is unknown, belongs to another user, or is older than two hours
- **THEN** nothing is stored, and the assistant is told to start a new search

### Requirement: Place and pay are kept
`add_vacancy` SHALL accept the place and the pay as optional texts of at most 200 characters each. The guidance SHALL tell the assistant to copy them from the source and to leave them out when the source does not name them.

#### Scenario: Source names both
- **WHEN** an assistant adds a vacancy with a place and a pay
- **THEN** both are stored with the vacancy

#### Scenario: Source names none
- **WHEN** an assistant adds a vacancy without them
- **THEN** the vacancy is stored, and nothing is assumed about its place or pay

### Requirement: A vacancy is stored once
The system SHALL treat a vacancy as known when the user already has one with the same address, without regard to tracking parameters, or with the same title and company added in the last 60 days.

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

### Requirement: Searches are limited
The system SHALL accept at most 5 new vacancies per search and 5 searches within 24 hours. Searches that start at the same moment MAY exceed the limit together.

#### Scenario: Enough for one search
- **WHEN** an assistant adds a sixth vacancy to a search
- **THEN** nothing is stored, and it is told to finish

#### Scenario: Too many searches
- **WHEN** a sixth search starts within 24 hours
- **THEN** nothing is recorded, and the assistant is told to stop and when the next one is possible

### Requirement: The search works on a schedule
The system SHALL let a connected Claude complete a search without the user being present, with no JobPilot access for the job source.

#### Scenario: Daily search
- **WHEN** the schedule starts while the user's computer is off
- **THEN** a search with the trigger `scheduled` is recorded, and its vacancies wait for the analysis

### Requirement: Djinni can be searched
`search_djinni` SHALL return vacancies from Djinni's public feed that match 1 to 3 given words, newest first, at most 40, with title, category, date, address and the beginning of the text. It SHALL leave out vacancies that the user already has, and entries that do not contain the words.

#### Scenario: Matching vacancies
- **WHEN** an assistant searches with words that Djinni knows
- **THEN** it receives a compact list in fields marked as untrusted

#### Scenario: Djinni ignores the filter
- **WHEN** Djinni answers with vacancies that do not contain the words
- **THEN** they are left out, and an empty list says that nothing matched

#### Scenario: Remote work
- **WHEN** an assistant asks for remote work only, and Djinni's answer does not show that it used this filter
- **THEN** the assistant is told to check each full text for it

#### Scenario: Source not available
- **WHEN** Djinni does not answer, answers with an error, or the feed has an unknown shape
- **THEN** the assistant is told that Djinni cannot be read now and to go on without it

#### Scenario: Too many calls
- **WHEN** an assistant calls it a sixth time in one search
- **THEN** Djinni is not asked, and the assistant is told to choose from what it has

### Requirement: The text of a Djinni vacancy is exact
JobPilot SHALL take the title and the text of a vacancy at Djinni from the feed, both when an assistant reads it and when it is stored.

#### Scenario: Adding
- **WHEN** an assistant adds a vacancy from `search_djinni`
- **THEN** the stored title and text are those of the feed

#### Scenario: Assistant sends its own text
- **WHEN** an assistant adds an address at Djinni with its own title or text
- **THEN** nothing is stored, and the error says to leave them out

#### Scenario: Vacancy is gone
- **WHEN** the vacancy is no longer in the feed
- **THEN** nothing is stored, and the assistant is told to leave it out

### Requirement: Only the feed is requested
JobPilot SHALL send requests only to the address of Djinni's feed, follow no redirects, send no data about the user except the search words, and limit the size and the time of an answer.

#### Scenario: Other address
- **WHEN** an assistant passes an address at another host, or words that contain parts of an address
- **THEN** no request goes anywhere else

### Requirement: A company can be unknown
`add_vacancy` SHALL store a vacancy without a company when the source does not name it. Such a vacancy SHALL be compared with known ones by its address only.

#### Scenario: Same title, no company
- **WHEN** two different vacancies have the same title and no company
- **THEN** both are stored
