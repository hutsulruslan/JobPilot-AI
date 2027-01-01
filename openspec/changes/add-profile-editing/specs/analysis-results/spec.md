# Spec Delta

## MODIFIED Requirements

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
