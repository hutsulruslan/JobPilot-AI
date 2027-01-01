# Design

## Context

See `proposal.md` for the motivation. After `add-profile-editing`, only the role `profile_writer` changes facts, it refuses tokens of applications, and such a token cannot even read unconfirmed facts. An import needs one narrow exception to this.

The flow:

```text
User gives a CV to Claude → Claude reads it → get_profile (what is already confirmed)
  → propose_profile_items (up to 30 facts per call, stored unconfirmed)
  → Claude tells the user to review them on the profile page
  → the user confirms, edits or deletes each one on the website
```

## Goals / Non-Goals

**Goals:**

- The worst result of a wrong or manipulated import is a list of unconfirmed facts that one click removes.

**Non-Goals:**

- Judging whether Claude read the CV correctly. The user does that.
- Parsing files in JobPilot.

## Decisions

### 1. Claude reads the CV, JobPilot stores only facts

*Alternatives:* uploading the file and parsing it in code is fragile for free layouts and makes JobPilot keep a document full of personal data. Uploading it for Claude to fetch adds storage and deletion duties and gains nothing, because Claude accepts files directly.

### 2. A third role that cannot confirm

`profile_proposer` may insert into `profile_items`, without permission for the column `confirmed_at`. Postgres itself then makes a confirmed proposal impossible, whatever the function does. It may also read all facts of the user, to find duplicates and count them; the function returns only numbers, never the hidden texts.

*Alternative:* an exception inside `profile_writer`. Then one wrong condition in a function could let an assistant confirm facts.

Two things remain visible to an application: by proposing a text it can learn whether that fact already waits, and by the limits how many wait. Both are its own earlier proposals in practice.

### 3. All or nothing, with positions in the error

A call either stores everything new or nothing. The model gets the position and the reason for each wrong fact and repeats the whole call, and duplicates make this safe.

*Alternative:* storing the valid part. Then the model has to work out what is missing, which is where repeated runs usually go wrong.

### 4. The rules for a fact exist once in SQL

A helper function checks kind, texts and period. `save_profile_item` and the new function both call it, so that the website and the import cannot drift apart. Zod gives the readable errors, as before.

### 5. Discarding takes the ids that the page shows

The button sends the ids of the listed facts, and the function deletes those of them that are still unconfirmed. This follows the rule of the confirm button: the user decides about what they saw. The function belongs to `profile_writer` and refuses applications.

### 6. The tool should ask each time

The other tools are set to "always allow", because nobody answers during a scheduled run. This one is used only in a conversation, so the setup guide recommends leaving it on "ask". A hidden instruction in a vacancy then cannot use it during a scheduled run. JobPilot cannot enforce or see this setting, so the limits above must hold without it.

## Risks / Trade-offs

- [A hidden instruction in a vacancy makes Claude propose a false fact] → It stays unconfirmed, is never evidence, and the user sees it. Tested with a vacancy that asks for it.
- [The user confirms without reading] → There is no "confirm all". Each fact is a click.
- [Claude rewords or invents] → The guidance forbids it. Three trial runs with a fictional CV compare the proposals with the text, also with one CV in Ukrainian.
- [Two similar facts with slightly different titles] → Not detected. The user sees both and deletes one.
- [The scheduled prompts on staging do not name this tool] → It stays valid. The server instructions say that proposals do not belong to a run.

## Migration Plan

One new migration. It replaces `save_profile_item` with a version that behaves the same. The older code keeps working with it. To undo: drop the two functions and the role, and restore the earlier function body. Proposed facts stay as unconfirmed facts.
