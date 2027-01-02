# analysis-results Specification

## Purpose

Shows users what their Claude concluded about their vacancies, in a form they can check against their own facts and the original text.

## Requirements

### Requirement: The user sees all their vacancies by result
The home page SHALL list the user's vacancies, and only theirs, grouped as Apply, Consider, Skip and Not analyzed, in this order. Each entry SHALL say how many requirements are supported and how many gaps there are.

#### Scenario: Vacancies in different states
- **WHEN** a user has analyzed, waiting, claimed and failed vacancies
- **THEN** the analyzed ones appear under their recommendation, and the others under Not analyzed with their own state

#### Scenario: Nothing to show
- **WHEN** the user has no vacancies
- **THEN** the page says so instead of showing empty groups

### Requirement: The list stays beside the open vacancy
On a screen at least 1000 pixels wide, the system SHALL show the list beside the open vacancy and mark the open one in the list, and the home page SHALL show the first vacancy of the list. On a narrower screen, the list and the vacancy SHALL be separate views, and the vacancy SHALL have a link back to the list. Each vacancy SHALL have its own address.

#### Scenario: Another vacancy on a wide screen
- **WHEN** a user has scrolled the list and opens a vacancy from it
- **THEN** the vacancy appears beside the list, is marked as open, and the list keeps its scroll position

#### Scenario: Home page on a wide screen
- **WHEN** a user with vacancies opens the home page
- **THEN** the first vacancy of the list is shown beside it and marked as open

#### Scenario: Narrow screen
- **WHEN** a user opens the home page on a phone and then a vacancy
- **THEN** they first see only the latest run and the list, then only the vacancy with a link back

#### Scenario: Direct address
- **WHEN** a user opens the address of their vacancy directly or goes back in the browser
- **THEN** the vacancy of that address is shown

### Requirement: Every match shows its evidence
The page of an analyzed vacancy SHALL show for each match the requirement, the explanation, and the title of every profile item that the match cites, and SHALL show gaps and open questions separately from matches. It SHALL mark a cited item that the user changed after the run started.

#### Scenario: Match with evidence
- **WHEN** a match cites two profile items
- **THEN** both are shown with the requirement they support

#### Scenario: Evidence changed later
- **WHEN** a cited profile item no longer exists or is no longer confirmed
- **THEN** the match stays visible and says that this evidence is no longer available

#### Scenario: Evidence edited later
- **WHEN** the user has edited a cited profile item after the run started
- **THEN** its current title is shown together with a note that the fact has changed since the analysis

#### Scenario: Evidence saved without changes
- **WHEN** the user has opened and saved a cited profile item without changing it
- **THEN** no note appears

#### Scenario: No matches
- **WHEN** an analysis has no matches
- **THEN** the page says that no requirement is supported

### Requirement: No score
The system SHALL NOT show a percentage, a rating or any other number that suggests a degree of fit. It SHALL state counts of supported requirements and gaps.

#### Scenario: Analyzed vacancy
- **WHEN** a vacancy has three matches and two gaps
- **THEN** the page says that three requirements are supported and that there are two gaps

### Requirement: The original text is shown as a quote
The page of a vacancy SHALL show the full stored text with its line breaks, marked as text from outside and separate from the analysis. Text from vacancies and analyses SHALL be shown as plain text only.

#### Scenario: Markup in a vacancy
- **WHEN** a vacancy contains HTML, a script or a hidden comment
- **THEN** all of it is visible as text and none of it has an effect

#### Scenario: Long text
- **WHEN** the text is long
- **THEN** the page shows its beginning and the user can open the rest

#### Scenario: Link to the source
- **WHEN** a vacancy has an address
- **THEN** the page names the host before the user follows the link, and the other site does not learn which page the user came from

### Requirement: A vacancy without an analysis explains itself
The page of a vacancy that has no analysis SHALL say why, and what happens next.

#### Scenario: Waiting, claimed or failed
- **WHEN** a user opens a vacancy that waits for a run, is claimed by one, or failed
- **THEN** the page names that state and shows the original text

### Requirement: The latest run is visible
The home page SHALL show when the latest run started, whether Claude reported it as manual or scheduled, how many of its vacancies were saved and failed, and its state.

#### Scenario: Run that stopped
- **WHEN** a run is recorded as running, but none of its claims is still valid
- **THEN** the page calls it stalled and says that the next run takes the open vacancies again

#### Scenario: Empty run
- **WHEN** a run found no vacancies
- **THEN** the page says that nothing was waiting

#### Scenario: No runs
- **WHEN** no run has ever started
- **THEN** the page says how a run starts

### Requirement: Other users' vacancies do not exist
The system SHALL answer a request for another user's vacancy exactly like a request for one that does not exist.

#### Scenario: Foreign address
- **WHEN** a user opens the address of another user's vacancy
- **THEN** they see the same "not found" page as for an unknown address

### Requirement: Results are readable for everyone
Every state SHALL be named in words and not by color alone. The pages SHALL work with a keyboard, on a screen 360 pixels wide, and in the dark and light setting of the device, with text contrast of at least 4.5 to 1.

#### Scenario: Narrow screen
- **WHEN** a user opens a vacancy on a phone
- **THEN** everything is reachable without scrolling sideways

### Requirement: A failure is not an empty result
When data cannot be loaded, the system SHALL say so and offer to try again, and SHALL NOT show the page as if there were no data.

#### Scenario: Database does not answer
- **WHEN** reading the vacancies fails
- **THEN** the user sees that loading failed, without internal details

### Requirement: Lines connect requirements with their evidence
Where there is room for two columns, the page of an analyzed vacancy SHALL show each cited fact once and connect every match with the facts it cites. Gaps SHALL have no line. The same connections SHALL be available as text to screen readers and wherever there is no room for lines.

#### Scenario: Shared fact
- **WHEN** two matches cite the same fact
- **THEN** the fact is shown once, with a line from each match

#### Scenario: One match in focus
- **WHEN** a user points at a match or reaches it with the keyboard
- **THEN** its lines and facts stand out from the others

#### Scenario: Narrow space
- **WHEN** there is no room for two columns
- **THEN** the facts are listed inside each match, without lines

#### Scenario: Changed or missing evidence
- **WHEN** a cited fact was edited or deleted after the run
- **THEN** the same notes are shown as without lines

#### Scenario: Size changes
- **WHEN** the window, the text size or the font changes the position of a box
- **THEN** the lines still end at their boxes

### Requirement: The latest search is visible
The vacancies page SHALL show when the latest search started, whether Claude reported it as manual or scheduled, and how many vacancies it added.

#### Scenario: Nothing new
- **WHEN** the latest search added no vacancies
- **THEN** the page says that Claude searched and found nothing new

#### Scenario: Never searched
- **WHEN** no search was ever started
- **THEN** the page says what is missing: the criteria, or a search by Claude

### Requirement: Place and pay are visible
The page of a vacancy SHALL show its place and its pay when they are known, and SHALL NOT show an empty entry when they are not.

#### Scenario: Only the place is known
- **WHEN** a user opens a vacancy that has a place and no pay
- **THEN** the page shows the place and nothing about the pay

### Requirement: The text of a vacancy is readable
The page of a vacancy SHALL show its text without formatting tags that have no attributes, with paragraphs and list entries on lines of their own, and with entities decoded. Comments, tags with attributes and unknown tags SHALL stay visible as text. The stored text SHALL NOT change, and the page SHALL NOT render HTML from a vacancy.

#### Scenario: Formatted text
- **WHEN** a vacancy contains `<p>`, `<ul>`, `<li>` and `&amp;`
- **THEN** the page shows paragraphs, list entries and "&" without tags

#### Scenario: Instruction in a comment
- **WHEN** a vacancy contains an HTML comment or a tag with words in an attribute
- **THEN** the user sees it as text

### Requirement: Invisible characters are announced
The page of a vacancy SHALL warn when its title, company or text contains invisible characters that can hide text or change its direction, and SHALL say how many there are. Characters that ordinary text needs, such as the joiners inside emoji, SHALL NOT cause a warning.

#### Scenario: Hidden text
- **WHEN** a vacancy contains text written with invisible Unicode tag characters
- **THEN** the page warns that Claude may have read something that the user cannot see

#### Scenario: Ordinary text
- **WHEN** a vacancy contains emoji, Ukrainian text and line breaks
- **THEN** there is no warning

### Requirement: The origin of a text is stated
The page of a vacancy from a search SHALL say beside the link to the original whether the assistant copied the text or JobPilot took it from the source.

#### Scenario: Added by Claude
- **WHEN** a user opens a vacancy that an assistant copied
- **THEN** the source is named with a link, and the page says that the assistant copied the text

#### Scenario: Taken from the feed
- **WHEN** a user opens a vacancy from Djinni
- **THEN** the source is named with a link, and the page says that JobPilot took the text from it

### Requirement: A missing company is stated
The list and the page of a vacancy SHALL say that the company is not named when it is unknown.

#### Scenario: Vacancy without a company
- **WHEN** a user opens a vacancy without a company
- **THEN** the page says "Company not named" in its place
