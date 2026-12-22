# On-device model and Italian: design

Approved 2026-12-22.

## Rule

The model picks and parses. Every word the player reads was written by hand and
checked in. The model never states a fact, never says whether a guess is right, and
never sees anything the player has not found. When it is missing, slow, refused by
the guardrails or wrong, the game plays as it did before.

Why: on macOS 27.3 the model matched 18 of 20 questions in English, Spanish and
Italian, parsed 3 of 3 findings and named 5 of 5 tactics, but the guardrails refused
2 of 3 lines it was asked to write.

## Languages

- English, Spanish (Rioplatense, *vos*) and Italian are the languages of the Mac app.
- Italian goes into the shared data, so the web build gets it too.
- Russian and Portuguese leave the Mac picker. They stay in the data and on the web.
  A Mac save set to either falls back to English.
- Text that only the Mac app shows is written in the three languages.

## Features

1. **Questions in your own words** (the line). The model chooses one of the words the
   player has found, or none. The witness answers with the written text through the
   existing `ask`. The word understood is shown under the question. Requests for the
   solution are turned away before the model is asked.
2. **Acta in prose.** A sentence becomes a draft of rows: employer, form, member, year.
   Names are resolved by the book in code; what does not resolve stays empty. The player
   files. Nothing hints whether a row is right.
3. **The trainee.** The model picks which of the player's own notes to misread and which
   kind of wrong conclusion to draw; the joke is a written line.
4. **The doorman.** The model names the tactic (flattery, threat, pity, bribe, honesty,
   none); fixed rules decide the outcome. It is never the only way to a clue.
5. **Previously.** Code collects events from the journal; the model picks three. Without
   it, the latest three.
6. **Night radio.** Written lines filled with live figures. No model.

## Layer

A single Swift type owns availability, sessions, greedy sampling, a time limit and
the fallback. Each job is one call with a closed set of answers. Requests are one-shot:
the context is 4096 tokens and history is not carried.

## Checks

- No missing Italian; placeholders and line counts match English; riddles can be solved
  from the Italian text.
- At least 50 phrases per language for each job the model does; 95% right, and no answer
  outside the words found. It runs on a Mac with the model, not in CI.
- A native reader should read the Italian story before release. Tests cannot show that
  prose is good.

## As built

- The model says in a few words what it is looking at before it chooses. Those words are
  dropped. Plain wording is settled in code and never reaches it.
- Clients, forms and the doorman are asked about twice, with the list turned round. Two
  different answers count as not understood, so a guess leaves the field empty.
- Questions to witnesses meet the 95% target on phrases not used for tuning. Clients, forms
  and the doorman do not on phrases with no plain wording in them; see
  `tools/measure_model.sh`.

## Order

Italian; model layer and questions; Acta; trainee and doorman; previously and radio.
