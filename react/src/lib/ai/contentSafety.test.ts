import { describe, expect, it } from 'vitest';
import {
  claimsLearningJudgment,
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
  ])('accepts the safety advice %j', (text) => {
    expect(requestsPersonalInformation(text)).toBe(false);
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
