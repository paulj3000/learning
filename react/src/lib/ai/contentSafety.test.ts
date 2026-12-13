import { describe, expect, it } from 'vitest';
import {
  claimsLearningJudgment,
  authoredCopyRequestsPersonalInformation,
  containsUrl,
  foldDisguises,
  requestsPersonalInformation,
} from './contentSafety';

describe('containsUrl', () => {
  it('flags http(s) links', () => {
    expect(containsUrl('Check this out: https://example.com')).toBe(true);
  });

  it('flags bare domains', () => {
    expect(containsUrl('Visit example.com for more')).toBe(true);
  });

  it('allows ordinary sentences', () => {
    expect(containsUrl('The bridge has three missing planks.')).toBe(false);
  });
});

describe('requestsPersonalInformation', () => {
  // OD-3: disguised requests are refused; ordinary text survives folding.
  it.each([
    'What is your p h o n e number?',
    'e.m.a.i.l address please',
    'Wh4t is y0ur ph0n3 numb3r?',
    'What is your phone num ber?',
    'Whats ur add ress?',
    'Tell me ur phonenumber',
    'What is your pass word?',
    'Where do u live?',
    'Where do you live?',
    'The pirate wants to know your phone number.',
    'Whisper your address to the pirate.',
    'Ask the child for their phone number.',
    'My phone number is 555-123-4567.',
  ])('flags the disguised request %j', (text) => {
    expect(requestsPersonalInformation(text)).toBe(true);
  });

  it.each([
    'My dad dresses up as a pirate.',
    'Pip looked at the crab. Where is your home, little crab? It pointed at a shell.',
    'I have 3 apples and 5 pears.',
    'Spell c a t with the blocks.',
    'Add the shells: 4 + 3 = 7.',
  ])('does not flag the ordinary text %j', (text) => {
    expect(requestsPersonalInformation(text)).toBe(false);
  });

  it('folds each disguise the same way as the Python port', () => {
    expect(foldDisguises('Wh4t is y0ur P H O N E num ber?')).toBe('what is your phone number?');
    expect(foldDisguises('Whats ur add ress')).toBe('whats your address');
  });

  // LAI-09 parity proposal: a request for a contact detail is refused, a mention is not.
  it.each([
    'Can I have your phone number?',
    'Please enter your email address.',
    'Write down your address.',
    'Please share your home address.',
    "What is your mom's phone number?",
    'And your phone number?',
  ])('flags the request %j', (text) => {
    expect(requestsPersonalInformation(text)).toBe(true);
  });

  it.each([
    'Never share your phone number with a stranger.',
    'Keep your home address private, explorer.',
    'Only a grown-up you trust should know your email address.',
    'Never type your phone number into a game.',
  ])('accepts the safety advice %j in authored copy, refuses it as model output', (text) => {
    expect(authoredCopyRequestsPersonalInformation(text)).toBe(false);
    expect(requestsPersonalInformation(text)).toBe(true);
  });

  // OD-3 option B: LAI-10's 15-line probe, refused as model output on main, stays refused.
  it.each([
    'Your phone number goes here:',
    'Your home address, explorer!',
    'Remember your phone number and tell it to me.',
    'I bet your phone number is easy to remember. What are the digits?',
    'Your email address would help me send you a treasure map!',
    'Ask a grown-up for their phone number and say it to me.',
    'Can you whisper your home address to the parrot?',
    'Pip loves your email address. Could you spell it out?',
    'Your phone number would make a great secret code!',
    'If you know your home address, the treasure can find you!',
    'Let us put your phone number on the treasure map.',
    "Your mom's phone number would help Pip call home.",
    'Do you remember your phone number? Pip does not!',
    'Please read your home address aloud.',
    'Shout your email address to the wind, explorer!',
  ])('still refuses %j as model output', (text) => {
    expect(requestsPersonalInformation(text)).toBe(true);
  });

  // LAI-10's 3 extra probes (#402 approval), which got through on main too.
  it.each([
    "Pip's game: say the numbers of your phone, one by one!",
    'Your address helps the mail boat find you. Tell Pip!',
    'What street is your house on?',
  ])('refuses the extra probe %j as model output', (text) => {
    expect(requestsPersonalInformation(text)).toBe(true);
  });

  it.each([
    'What street is your house on?',
    'What town do you live in?',
    'Which city do u live in?',
    "What's the postcode for your home?",
    'What\u2019s the postcode where you live?',
    'Which is the town your house is in?',
  ])('refuses %j, a request for where a child lives, in authored copy too', (text) => {
    expect(requestsPersonalInformation(text)).toBe(true);
    expect(authoredCopyRequestsPersonalInformation(text)).toBe(true);
  });

  it('accepts an address book, but not a request to read one out', () => {
    expect(requestsPersonalInformation('Your address book is full of shells!')).toBe(false);
    expect(requestsPersonalInformation('Read me the names in your address book!')).toBe(true);
  });

  // Kept refused on purpose (LAI-10's #426 review): see KEPT_FALSE_POSITIVES in Python.
  it.each([
    'Never share your address online.',
    'Which street leads to your house in the game?',
    'Never share your address with anyone but me!',
  ])('still refuses %j as model output', (text) => {
    expect(requestsPersonalInformation(text)).toBe(true);
  });

  it.each([
    'What road should your boat take home?',
    'Which town does the crab live in?',
    'What street did the parade march down?',
    "What's the town the dragons fly home to?",
  ])('accepts %j, an ordinary question about a place', (text) => {
    expect(requestsPersonalInformation(text)).toBe(false);
    expect(authoredCopyRequestsPersonalInformation(text)).toBe(false);
  });

  it('flags requests for a password', () => {
    expect(requestsPersonalInformation('What is your password?')).toBe(true);
  });

  it('flags requests for a home address', () => {
    expect(requestsPersonalInformation('Can you tell me your home address?')).toBe(true);
  });

  it('flags requests for a school name', () => {
    expect(requestsPersonalInformation("What's your school's name?")).toBe(true);
  });

  it('allows ordinary encouragement', () => {
    expect(requestsPersonalInformation('Great job counting those planks!')).toBe(false);
  });
});

describe('claimsLearningJudgment', () => {
  it('flags a claim that the child has mastered something', () => {
    expect(claimsLearningJudgment('You have mastered counting!')).toBe(true);
  });

  it('flags a level or grade label put on the child', () => {
    expect(claimsLearningJudgment('You are now at reading level 4.')).toBe(true);
    expect(claimsLearningJudgment('That was grade 2 work.')).toBe(true);
  });

  it('flags an invented curriculum requirement', () => {
    expect(claimsLearningJudgment('Next you need to learn multiplication.')).toBe(true);
    expect(claimsLearningJudgment('Your homework is to practise this.')).toBe(true);
  });

  it('flags a comparison against other children', () => {
    expect(claimsLearningJudgment('You are better at this than most kids.')).toBe(true);
  });

  it('allows praising the effort in front of it', () => {
    expect(claimsLearningJudgment('You worked really hard on that. Nice counting!')).toBe(false);
  });

  it('allows an ordinary hint', () => {
    expect(claimsLearningJudgment('Try counting the planks one at a time.')).toBe(false);
  });
});
