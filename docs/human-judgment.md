# Human judgment

The agent gathers evidence and drafts fixes. The founder decides. Four design choices keep that real.

## 1. A guess before the result

While the three browsers run, the founder is asked one question: how many companies get data before a visitor clicks? It takes one tap and never blocks the scan. The report opens with the real number beside "You guessed N", and the guess is written into the fix plan.

Why: a person shown a finding first tends to accept it. A person who has already committed to their own answer has something to compare it with. This follows the research on cognitive forcing functions (Buçinca et al., 2021). An earlier version asked four questions and held the result back until they were answered; the founder testing it found that annoying, so it was cut to one optional question.

## 2. Evidence side by side, no ruling

Each finding shows "Your policy says" beside "Your site did". The policy side is the policy's own words, cut from the fetched text by position. The site side is the script address and cookies the browser recorded. The words "compliant", "violation" and "illegal" and any score never appear; a test checks this for the fix plan.

Why: whether a difference matters depends on things the agent cannot know: whether the tool was added on purpose, who the visitors are, what an advisor would say.

## 3. The founder makes the call on every finding

Each finding ends with "Your call": I will fix this, This is intended, or I need advice. The agent proposes a fix but does not choose. The downloaded plan is organised by those choices, and anything left untouched is listed under "Not decided yet", never as resolved.

## 4. The founder can check the agent's work

- The switch on the map lets the founder see for themselves what refusing and accepting change.
- Real screenshots show the page as the scanner saw it, including whether a banner appeared.
- Every policy quote links to the policy.
- "How this scan was produced" lists each visit, each model call and its token count, and anything discarded.

## What the agent says about itself

- Requests it cannot identify are listed as "I'm not sure what these are" and not counted.
- With no model available it says statements were found by fixed word patterns and may be incomplete.
- When a visit does not finish it says the picture may be incomplete.
- It states where the scan ran from, because banners vary by country.
