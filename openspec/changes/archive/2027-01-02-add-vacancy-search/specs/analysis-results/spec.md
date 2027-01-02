# Spec Delta

## ADDED Requirements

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
The page of a vacancy that an assistant added SHALL say that the text was copied by the assistant, beside the link to the original.

#### Scenario: Added by Claude
- **WHEN** a user opens a vacancy from a search
- **THEN** the source is named with a link, and the page says who copied the text
