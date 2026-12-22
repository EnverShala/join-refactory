// @ts-check
// Demo content for the guest (EN). Structurally identical to demo-de.js. All people and addresses are fictional.
export default {
  labels: [
    { name: 'Design', color: 'violet' },
    { name: 'Development', color: 'blue' },
    { name: 'Marketing', color: 'orange' },
    { name: 'Organization', color: 'teal' },
    { name: 'Urgent', color: 'red' },
  ],
  contacts: [
    { name: 'Anna Example', email: 'anna.example@example.com', phone: '+49 30 1234501' },
    { name: 'Ben Sample', email: 'ben.sample@example.com', phone: '+49 30 1234502' },
    { name: 'Clara Bird', email: 'clara.bird@example.com', phone: '+49 30 1234503' },
    { name: 'David Long', email: 'david.long@example.com', phone: '+49 30 1234504' },
    { name: 'Emma Ross', email: 'emma.ross@example.com', phone: '+49 30 1234505' },
    { name: 'Felix Summer', email: 'felix.summer@example.com', phone: '+49 30 1234506' },
  ],
  tasks: [
    { title: 'Set team goals for the quarter', description: 'Collect proposals from the team and summarize them on one page.', columnIndex: 0, priority: 'medium', dueInDays: 7, contactIdx: [0, 1], labelIdx: [3] },
    { title: 'Redesign the home page', description: 'Draft a clearer home page with larger buttons.', columnIndex: 0, priority: 'urgent', dueInDays: 3, contactIdx: [2], labelIdx: [0, 4], subtasks: [{ title: 'Sketch draft', done: true }, { title: 'Gather feedback', done: false }] },
    { title: 'Prepare the newsletter', description: 'Collect topics and agree on a send date.', columnIndex: 0, priority: 'low', dueInDays: 14, contactIdx: [4], labelIdx: [2] },
    { title: 'Evaluate customer feedback', description: 'Summarize last week\'s responses in three key points.', columnIndex: 0, priority: 'medium', dueInDays: 10, contactIdx: [5, 0], labelIdx: [3] },
    { title: 'Build the sign-up form', description: 'The form validates input and shows clear error messages.', columnIndex: 1, priority: 'urgent', dueInDays: 2, contactIdx: [1], labelIdx: [1, 4], subtasks: [{ title: 'Validation', done: true }, { title: 'Error texts', done: false }, { title: 'Tests', done: false }] },
    { title: 'Unify the icons', description: 'Bring all symbols to the same stroke width and size.', columnIndex: 1, priority: 'low', dueInDays: 6, contactIdx: [2], labelIdx: [0] },
    { title: 'Create a social media plan', description: 'Plan posts for four weeks.', columnIndex: 1, priority: 'medium', dueInDays: 9, contactIdx: [4, 3], labelIdx: [2] },
    { title: 'Check accessibility', description: 'Test the key pages with keyboard and screen reader.', columnIndex: 2, priority: 'urgent', dueInDays: 4, contactIdx: [3], labelIdx: [1] },
    { title: 'Write the release notes', description: 'Describe the main changes in plain words.', columnIndex: 2, priority: 'medium', dueInDays: 5, contactIdx: [0], labelIdx: [3] },
    { title: 'Test the data backup', description: 'Run through export and import once, end to end.', columnIndex: 2, priority: 'low', dueInDays: 12, contactIdx: [1, 5], labelIdx: [1] },
    { title: 'Hold the project kickoff', description: 'Discuss goals, roles and dates with the whole team.', columnIndex: 3, priority: 'medium', dueInDays: -3, contactIdx: [0, 2], labelIdx: [3] },
    { title: 'Agree on logo variants', description: 'The variant with the clearest contrast was chosen.', columnIndex: 3, priority: 'low', dueInDays: -6, contactIdx: [2], labelIdx: [0], subtasks: [{ title: 'Collect variants', done: true }, { title: 'Vote', done: true }] },
  ],
};
