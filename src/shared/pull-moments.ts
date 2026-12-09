// The PULL framework as Sparkle custom moments.
//
// PULL is Rob Snyder's framework for demand: a buyer has a Project that is Unavoidable right now,
// has looked at a List of options, and those options have Limitations. These definitions are what
// Sparkle listens for in a sales call. `pnpm moments:sync` creates them in the Sparkle account, and
// pull.ts turns the moments Sparkle finds into a score.
//
// Every turn is sent to Sparkle with the speaker labelled "(seller)" or "(buyer)", which is how a
// definition can say who has to be speaking.
//
// Wording follows Rob's public call-review rubric (MIT):
// https://github.com/RSSnyder13/rob-snyder-reviews-your-sales-calls

import type { MomentDef, PartInfo } from "./framework.ts";

export type Letter = "P" | "U" | "L1" | "L2";

export const PARTS: (PartInfo & { key: Letter })[] = [
  {
    key: "P",
    badge: "P",
    name: "Project",
    question: "Is there something they're already trying to get done?",
    empty: "The buyer never named something they're working on right now.",
    color: "var(--green)",
    max: 25,
  },
  {
    key: "U",
    badge: "U",
    name: "Unavoidable",
    question: "Why can't it wait?",
    empty: "Nothing the buyer said makes this impossible to put off.",
    color: "var(--teal)",
    max: 25,
  },
  {
    key: "L1",
    badge: "L",
    name: "List of options",
    question: "What have they tried or looked at?",
    empty: "The buyer didn't name anything they've tried or considered.",
    color: "var(--blue)",
    max: 25,
  },
  {
    key: "L2",
    badge: "L",
    name: "Limitations",
    question: "Why don't those options get them there?",
    empty: "The buyer didn't say why their current options fall short.",
    color: "var(--violet)",
    max: 25,
  },
];

export type Kind =
  | "buyer_project"
  | "buyer_unavoidable"
  | "buyer_options"
  | "buyer_limitations"
  | "buyer_pulls"
  | "buyer_brush_off"
  | "seller_asks_project"
  | "seller_asks_why_now"
  | "seller_asks_options"
  | "seller_recaps"
  | "seller_tests_no_pull"
  | "seller_pitches"
  | "seller_convinces"
  | "seller_leads";

export type PullMoment = MomentDef & { name: Kind; part?: Letter };

const WHO = "Speakers are labelled (buyer) or (seller).";

export const MOMENTS: PullMoment[] = [
  {
    name: "buyer_project",
    label: "Project",
    color: "green",
    role: "other",
    tone: "pull",
    part: "P",
    when: `The buyer names a specific piece of work they or their team are already doing or have committed to do: something on their to-do list now, with an owner or a date, whether or not the seller's product exists. ${WHO}`,
    not_when:
      "The buyer describes a pain, a complaint, a wish or a general goal with no work under way. The buyer says the seller's product sounds interesting or useful. The seller describes what the buyer should do. Anyone talks about how things work today.",
    examples: {
      fire: [
        "We're opening two new warehouses in March and I have to get forty people trained before then.",
        "I've been asked to move us off spreadsheets for forecasting this quarter, that's my main thing right now.",
        "We're in the middle of rebuilding our onboarding, my team started on it last month.",
      ],
      skip: [
        "Onboarding has always been a bit of a headache for us.",
        "It would be nice to have better reporting someday.",
        "Yeah, growth is a big priority for the company.",
      ],
    },
    min_confidence: 0.5,
  },
  {
    name: "buyer_unavoidable",
    label: "Unavoidable",
    color: "teal",
    role: "other",
    tone: "pull",
    part: "U",
    when: `The buyer says why their project can't wait or be dropped: a deadline with a consequence, a commitment to a board, a customer or a regulator, a contract, an audit, a launch, or something else that breaks if it isn't done. ${WHO}`,
    not_when:
      "The buyer only says it is important, a priority, or that they'd like it soon, with nothing that forces it. The buyer says it can wait or there is no timeline. The seller says the buyer should hurry or names a deadline of the seller's own.",
    examples: {
      fire: [
        "If the new reps aren't ramped by January we miss the number we already gave the board.",
        "The audit is in six weeks and we fail it if this isn't in place.",
        "Our biggest customer told us they walk in April unless we fix this.",
      ],
      skip: [
        "Yes, this is definitely important to us.",
        "We'd love to get to it at some point this year.",
        "There's no hard date on it, honestly.",
      ],
    },
    min_confidence: 0.5,
  },
  {
    name: "buyer_options",
    label: "Option",
    color: "blue",
    role: "other",
    tone: "pull",
    part: "L1",
    when: `The buyer names a way they have tried, use now, or are considering for getting their project done: another vendor or tool, building it themselves, hiring someone, an agency, a spreadsheet or manual process, and does not say what is wrong with it. ${WHO}`,
    not_when:
      "The buyer says why an option falls short or failed, which is a limitation. The seller names competitors or alternatives. The buyer asks what the seller's product does.",
    examples: {
      fire: [
        "We looked at Northwind and we've also talked about building something in-house.",
        "Right now we do it in a shared spreadsheet and one person's time.",
        "We hired a contractor for it last year.",
      ],
      skip: [
        "The spreadsheet falls apart once you have more than ten reps.",
        "How are you different from Northwind?",
        "I'm not sure what's out there, to be honest.",
      ],
    },
    min_confidence: 0.5,
  },
  {
    name: "buyer_limitations",
    label: "Limitation",
    color: "violet",
    role: "other",
    tone: "pull",
    part: "L2",
    when: `The buyer says, in their own words, why an option they tried or considered doesn't get their project done: what broke, what it can't do, why it's too slow, too costly or too risky for this project. ${WHO}`,
    not_when:
      "The buyer is unhappy in general without naming an option and how it fails. The seller explains what is wrong with a competitor or with the buyer's current approach. The buyer objects to the seller's own product or price.",
    examples: {
      fire: [
        "We tried Northwind but it took three months to set up and we don't have three months.",
        "Building it ourselves would pull two engineers off the roadmap and I can't do that.",
        "The spreadsheet falls apart once you have more than ten reps.",
      ],
      skip: [
        "The whole process is just frustrating.",
        "Your price is higher than I expected.",
        "We use Northwind today.",
      ],
    },
    min_confidence: 0.5,
  },
  {
    name: "buyer_pulls",
    label: "Trying to buy",
    color: "green",
    role: "other",
    tone: "pull",
    part: "U",
    when: `The buyer, without being asked, tries to move toward buying or starting: asks what it costs in order to buy, how to get started, for a contract or order form, how fast it can be in place, proposes a next meeting with a date or brings in a decision-maker, or says they need this. ${WHO}`,
    not_when:
      "The seller suggested the next step first and the buyer only agrees. The buyer asks a hypothetical like what the process would be if they went ahead. The buyer asks in passing what this kind of thing usually costs, with no quantity, date or wish to start. The buyer says to send more information, that they will think about it, or that it is interesting.",
    examples: {
      fire: [
        "How fast could we get this in? Can you meet my CTO tomorrow?",
        "OK, I need this. What do I have to sign?",
        "What does it cost for forty seats, and can we start this month?",
      ],
      skip: [
        "Sure, next week works.",
        "If we did move forward, what would that look like?",
        "Out of curiosity, what do you charge for this kind of thing?",
        "Send me some info and I'll take a look.",
      ],
    },
    // A high bar: this one decides the "they pulled" verdict at the top of a result.
    min_confidence: 0.85,
  },
  {
    name: "buyer_brush_off",
    label: "Polite interest",
    color: "gray",
    role: "other",
    tone: "flat",
    when: `The buyer is polite or positive without moving toward buying: says it's interesting, cool or exactly what the industry needs, asks for a deck or more information, says they'll think about it, loop in the team or circle back later, or that it isn't a priority right now. ${WHO}`,
    not_when:
      "The buyer asks to start, asks for a contract, or proposes a meeting with a date themselves. The buyer names a project, a deadline or an option. The seller offers to send something.",
    examples: {
      fire: [
        "This is really interesting. Send me a deck and I'll share it with the team.",
        "Let me think about it and circle back next quarter.",
        "Honestly this is exactly what the industry needs.",
      ],
      skip: [
        "Can you send the order form today?",
        "Let's get my CTO on a call Thursday.",
        "I'll send you the deck after this.",
      ],
    },
    min_confidence: 0.55,
  },
  {
    name: "seller_asks_project",
    label: "Asked about their project",
    color: "blue",
    role: "self",
    tone: "good",
    part: "P",
    when: `The seller asks an open question to find out what the buyer is trying to get done right now, or why they took the call and what would make it useful. ${WHO}`,
    not_when:
      "The seller asks about pain points, how things work today, or what the buyer would wish for. The seller asks a question that steers toward the seller's product. The buyer asks the question.",
    examples: {
      fire: [
        "Why did you take the call? What would be most helpful to get out of it?",
        "Is there something in particular you're trying to solve right now?",
        "What are you working on at the moment that made this worth half an hour?",
      ],
      skip: [
        "What are your biggest pain points with onboarding?",
        "Wouldn't it be great if all of that was automatic?",
        "How does your process work today?",
      ],
    },
    min_confidence: 0.5,
  },
  {
    name: "seller_asks_why_now",
    label: "Asked why now",
    color: "teal",
    role: "self",
    tone: "good",
    part: "U",
    when: `The seller asks what forces the buyer's project to happen now: why not wait, what happens if it doesn't get done, or what the deadline is tied to. ${WHO}`,
    not_when:
      "The seller tells the buyer they should hurry, or offers a discount that expires. The seller asks about budget or who signs. The buyer asks about timing.",
    examples: {
      fire: [
        "Why not wait and do this next year?",
        "What happens if this isn't done by January?",
        "What's driving the March date?",
      ],
      skip: [
        "The discount is only good until Friday.",
        "Do you have budget set aside for this?",
        "When would you like to start?",
      ],
    },
    min_confidence: 0.5,
  },
  {
    name: "seller_asks_options",
    label: "Asked about their options",
    color: "violet",
    role: "self",
    tone: "good",
    part: "L1",
    when: `The seller asks what the buyer has tried, uses or is looking at to get the project done, or whether those options are good enough. ${WHO}`,
    not_when:
      "The seller runs down a competitor. The seller asks which features the buyer wants. The buyer asks how the seller compares.",
    examples: {
      fire: [
        "What have you tried so far?",
        "Are your existing options good enough?",
        "What else are you looking at for this?",
      ],
      skip: [
        "Northwind is really built for much bigger teams than yours.",
        "Which of these features matters most to you?",
        "How do you compare to Northwind?",
      ],
    },
    min_confidence: 0.5,
  },
  {
    name: "seller_recaps",
    label: "Played it back",
    color: "teal",
    role: "self",
    tone: "good",
    when: `The seller plays back the buyer's situation in the buyer's terms and checks it: what they are trying to do, why now, and why what they have isn't enough, then asks if that's right. ${WHO}`,
    not_when: "The seller summarizes their own product or the agenda. The seller recaps next steps at the end of the call.",
    examples: {
      fire: [
        "So you're trying to ramp forty reps by January, and the spreadsheet isn't enough because nobody keeps it current. Did I get that right?",
        "Let me check I have this: the audit is in six weeks and the contractor can't finish in time?",
      ],
      skip: [
        "So to recap, we do onboarding, coaching and analytics.",
        "Great, so I'll send the deck and we'll talk next week.",
      ],
    },
    min_confidence: 0.55,
  },
  {
    name: "seller_tests_no_pull",
    label: "Checked for no PULL",
    color: "teal",
    role: "self",
    tone: "good",
    when: `The seller makes it easy for the buyer to say this isn't a priority: says it's fine if it's not, points out they aren't hearing urgency, asks whether this is a need now or something to explore later, or offers to end the call. ${WHO}`,
    not_when: "The seller asks for the sale or for a next meeting. The seller asks why now without giving the buyer a way out.",
    examples: {
      fire: [
        "I'm not hearing you say you need this right now. Is that fair?",
        "It's completely fine if this isn't a priority. Is it more of a next-year thing?",
        "It sounds like what I'm working on isn't that relevant for you, and that's OK.",
      ],
      skip: ["Can we get something on the calendar for next week?", "So are you ready to move forward?"],
    },
    min_confidence: 0.55,
  },
  {
    name: "seller_pitches",
    label: "Pitched",
    color: "orange",
    role: "self",
    tone: "flat",
    when: `The seller presents their own product or company: describes what it does, lists features, tells the company story or vision, starts a demo or shares a deck. ${WHO}`,
    not_when:
      "The seller answers a direct question from the buyer in a sentence or two. The seller asks a question. The seller sets the agenda or makes small talk. The buyer describes their own tools.",
    examples: {
      fire: [
        "So what we've built is an AI platform that automates all of that end to end, let me walk you through it.",
        "Let me share my screen and show you the dashboard.",
        "We were founded two years ago with the vision of reinventing how teams onboard.",
      ],
      skip: ["Yes, it works with Salesforce.", "Mind if I ask a few questions first?", "We use Northwind for that today."],
    },
    min_confidence: 0.55,
  },
  {
    name: "seller_convinces",
    label: "Tried to convince",
    color: "red",
    role: "self",
    tone: "bad",
    when: `The seller pushes against what the buyer said: argues with an objection, insists the buyer needs this, manufactures urgency with a deadline or discount of the seller's own, or keeps selling after the buyer hesitates. ${WHO}`,
    not_when:
      "The seller asks a question to understand the objection. The seller accepts that it isn't a fit. The seller answers a factual question. The buyer pushes back.",
    examples: {
      fire: [
        "I hear you, but honestly you can't afford not to do this.",
        "If you sign by Friday I can take twenty percent off.",
        "But think about how much time you're wasting every single week.",
      ],
      skip: [
        "That's fair. What makes it not a priority right now?",
        "It sounds like this isn't the right time, and that's fine.",
        "It's twelve dollars a seat.",
      ],
    },
    min_confidence: 0.55,
  },
  {
    name: "seller_leads",
    label: "Leading question",
    color: "pink",
    role: "self",
    tone: "bad",
    when: `The seller asks a question that fishes for agreement or for pain instead of finding out what the buyer is doing: a leading question with the answer built in, a magic-wand or ideal-world question, or digging for pain points. ${WHO}`,
    not_when:
      "The seller asks an open question about what the buyer is working on, why now, or what they've tried. The seller checks a recap. The buyer asks the question.",
    examples: {
      fire: [
        "Wouldn't it be great if onboarding just ran itself?",
        "If you had a magic wand, what would you fix?",
        "What are your biggest pain points with the current process?",
      ],
      skip: [
        "What are you trying to get done this quarter?",
        "What have you tried so far?",
        "Did I get that right?",
      ],
    },
    min_confidence: 0.55,
  },
];

export const DEFS = Object.fromEntries(MOMENTS.map((m) => [m.name, m])) as Record<Kind, PullMoment>;

export const CREDIT = {
  framework: "https://thephysicsofstartups.substack.com/p/the-pull-quickstart-guide",
  rubric: "https://github.com/RSSnyder13/rob-snyder-reviews-your-sales-calls",
  sparkle: "https://www.sparkle.ai",
};
