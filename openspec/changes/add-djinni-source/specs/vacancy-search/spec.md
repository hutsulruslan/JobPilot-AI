# Spec Delta

## ADDED Requirements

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
