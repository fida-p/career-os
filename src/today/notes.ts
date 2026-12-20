export type TechNote = {
  subject: string
  match: RegExp
  title: string
  example: string
  question: string
  choices: [string, string, string]
  answer: string
  why: string
  tryIt: string
}

export const techNotes: TechNote[] = [
  {
    subject: 'SQL',
    match: /\b(joins?|sql|postgres(?:ql)?|mysql)\b/i,
    title: 'When a join multiplies rows',
    example: 'One order has two items and three payments. You join items to payments on the order ID alone.',
    question: 'How many rows does the inner join return?',
    choices: ['2 rows', '3 rows', '6 rows'], answer: '6 rows',
    why: 'Each item pairs with all three payments. Adding the payment amounts after this join would double the total.',
    tryIt: 'Group each table by order ID before joining. Compare the payment total before and after the join.',
  },
  {
    subject: 'Python',
    match: /\b(python|lists?|slicing)\b/i,
    title: 'Two names, one list',
    example: 'Start with a = [1, 2]. Run b = a and then b.append(3).',
    question: 'What does print(a) show?',
    choices: ['[1, 2]', '[1, 2, 3]', '[3]'], answer: '[1, 2, 3]',
    why: 'Both names point to the same list. Appending through either name changes that list.',
    tryIt: 'Repeat with b = a.copy(). Then try a nested list to see what a shallow copy still shares.',
  },
  {
    subject: 'Git',
    match: /\b(git|github|commits?|staging)\b/i,
    title: 'What did you actually stage?',
    example: 'You edit a tracked file, stage it with git add, then edit it again. You run git commit without any file arguments.',
    question: 'Which edits go into the commit?',
    choices: ['First only', 'Second only', 'Both'], answer: 'First only',
    why: 'Git commits the staged snapshot. Later edits stay in your working tree until you stage them.',
    tryIt: 'Compare git diff with git diff --staged before your next commit. Explain each difference.',
  },
  {
    subject: 'Data cleaning',
    match: /\b(data cleaning|nulls?|missing values|count)\b/i,
    title: 'What counts as missing?',
    example: 'A score column contains 0, 8 and NULL. COUNT(*) returns 3.',
    question: 'What does COUNT(score) return?',
    choices: ['1', '2', '3'], answer: '2',
    why: 'COUNT(score) skips NULL values. Zero is a recorded score, so it counts.',
    tryIt: 'Subtract COUNT(score) from COUNT(*) to count the missing scores in one query.',
  },
  {
    subject: 'Statistics',
    match: /\b(statistics|median|outliers?|averages?|mean)\b/i,
    title: 'The slow request',
    example: 'Five requests took 10, 11, 12, 13 and 954 milliseconds. The mean was 200 ms.',
    question: 'What was the median?',
    choices: ['12 ms', '13 ms', '200 ms'], answer: '12 ms',
    why: 'The median is the middle observation in sorted order. One slow request pulled the mean well above four of the five observations.',
    tryIt: 'Replace 954 with 19. Recalculate both measures and decide which one best describes a typical request.',
  },
  {
    subject: 'HTTP',
    match: /\b(http|apis?|rest|caching|etag)\b/i,
    title: 'A response with no body',
    example: 'A browser sends a conditional GET with an ETag from its cache. The server confirms that the cached version is still current.',
    question: 'Which status tells the browser to reuse it?',
    choices: ['200', '204', '304'], answer: '304',
    why: '304 Not Modified tells the client its stored representation is still valid. A 204 response alone gives no such instruction.',
    tryIt: 'Open the Network panel with caching enabled. Look for If-None-Match on a request and compare the response size.',
  },
  {
    subject: 'Machine learning',
    match: /\b(machine learning|ml|classification|accuracy|recall)\b/i,
    title: 'The 99% accuracy trap',
    example: 'Only 10 of 1,000 transactions are fraudulent. A model labels every transaction legitimate.',
    question: 'What fraction of the fraud does it catch?',
    choices: ['0%', '1%', '99%'], answer: '0%',
    why: 'The model gets 990 labels right but misses all ten fraud cases. Its fraud recall is zero.',
    tryIt: 'Draw a confusion matrix. Change two fraud predictions to correct detections, then recompute recall and accuracy.',
  },
  {
    subject: 'JavaScript',
    match: /\b(javascript|typescript|js|promises?|async)\b/i,
    title: 'Which runs first?',
    example: 'A script prints A, queues a resolved promise’s .then() to print B, then prints C synchronously.',
    question: 'What order appears in the console?',
    choices: ['A B C', 'A C B', 'B A C'], answer: 'A C B',
    why: 'The promise callback runs as a microtask after the current synchronous code finishes, even when the promise is already resolved.',
    tryIt: 'Add a zero-delay timer that prints D. Predict its position before running the script.',
  },
  {
    subject: 'SQL',
    match: /\b(joins?|sql|postgres(?:ql)?|mysql)\b/i,
    title: 'Where did the customer go?',
    example: 'A LEFT JOIN pairs customers with orders. One customer has no orders. You add WHERE orders.paid = TRUE.',
    question: 'Does that customer stay in the result?',
    choices: ['Yes', 'No', 'It depends'], answer: 'No',
    why: 'The unmatched order fields are NULL. The WHERE condition keeps only rows that evaluate to true.',
    tryIt: 'Move the paid condition into the ON clause. Check that customers with no paid orders now appear.',
  },
  {
    subject: 'Python',
    match: /\b(python|loops?|range)\b/i,
    title: 'Where a range stops',
    example: 'You want to visit every third index in a list of ten items, starting at zero.',
    question: 'What is the last value of range(0, 10, 3)?',
    choices: ['6', '9', '10'], answer: '9',
    why: 'The sequence is 0, 3, 6, 9. The stop value is excluded, and the next step would land on 12.',
    tryIt: 'Change the stop value to 9 and write down the sequence before checking with list(range(0, 9, 3)).',
  },
  {
    subject: 'Data structures',
    match: /\b(stacks?|queues?|data structures|algorithms?)\b/i,
    title: 'The undo button',
    example: 'An editor pushes three actions onto a stack in order. You type a word, underline it, then change its color.',
    question: 'Which action does the first pop remove?',
    choices: ['Typing', 'Underline', 'Color'], answer: 'Color',
    why: 'A stack removes the most recent item first. An undo history can use this order to reverse the latest action.',
    tryIt: 'Draw a second stack for redo. Move the last two actions across, then redo one action.',
  },
  {
    subject: 'Testing',
    match: /\b(tests?|testing|validation|boundaries)\b/i,
    title: 'Catch the off-by-one bug',
    example: 'A form should accept 1 to 60 minutes inclusive. The code checks minutes > 0 and minutes < 60.',
    question: 'Which input exposes the bug?',
    choices: ['0', '59', '60'], answer: '60',
    why: 'The strict upper comparison rejects the last valid value. Both the specification and the code reject zero.',
    tryIt: 'Test the points just below, at and just above both limits. Write the expected results first.',
  },
]

export const studyTips = [
  {
    title: 'Rebuild it from memory',
    method: 'Close the example. Write the smallest working version you can remember, then compare it with the original.',
    exercise: 'Pick a query you just studied. Recreate the table names, join condition and filter without looking. Circle the first part you missed.',
    check: 'Tomorrow, try the same query again. Count how many times you need to look back.',
  },
  {
    title: 'Predict before you run',
    method: 'Writing down an expected result makes a mistaken assumption easier to spot.',
    exercise: 'Choose a function and write down the output for a normal input, an empty input and a boundary value. Then run all three.',
    check: 'For each surprise, write one sentence explaining which assumption failed.',
  },
  {
    title: 'Use a smaller failing example',
    method: 'A short example lets you test one explanation for a bug at a time.',
    exercise: 'Copy a failing case into a scratch file. Remove one input or line at a time while keeping the same failure.',
    check: 'Can you point to the exact input that triggers the problem? Keep that case as a regression test.',
  },
  {
    title: 'Change one detail',
    method: 'A small variation can reveal whether you understood the rule or memorized an example.',
    exercise: 'Solve a familiar problem. Then change one condition, such as allowing duplicate values, and predict what must change in your solution.',
    check: 'Explain why the original solution still works or show the smallest case where it fails.',
  },
  {
    title: 'Explain the trade-off',
    method: 'Choosing between two workable solutions is a useful way to practice technical interviews.',
    exercise: 'Take a recent task. Describe two ways to solve it and name one cost of each, such as extra memory or more database reads.',
    check: 'Name one change in the requirements that would make you switch to the other solution.',
  },
  {
    title: 'Make tomorrow easier to start',
    method: 'End a study session with one concrete question you can answer next time.',
    exercise: 'In your notes, replace “continue Python” with a prompt such as “How would I remove duplicates while keeping the original order?”',
    check: 'At your next session, try answering before opening the reference. Save a tiny example that proves your answer.',
  },
]

// The dashboard already supplies a calendar date in the owner's timezone.
// Use UTC only to count calendar days without daylight-saving shifts.
export function noteOfDay(date: string | undefined, task: string) {
  const timestamp = date ? Date.parse(date + 'T00:00Z') : NaN
  const day = Number.isFinite(timestamp) ? Math.floor(timestamp / 86400000) : 0
  const matches = techNotes.filter(note => note.match.test(task))
  const candidates = matches.length ? matches : techNotes
  const index = (size: number) => ((day % size) + size) % size
  return { tech: techNotes.indexOf(candidates[index(candidates.length)]), study: index(studyTips.length) }
}
