# HearMi Connect

Build a very simple but functional MVP web application for deaf–hearing communication.

PRODUCT NAME

HearMi

TAGLINE

Your phone becomes your ears and voice in real-time conversations.

PRODUCT GOAL

Build a web-based accessibility communication tool that helps a deaf or hard-of-hearing user understand a hearing speaker through:

- live speech-to-text captions

- a responsive animated sign-avatar area

And allows the deaf or hard-of-hearing user to reply by:

- typing text

- converting that typed text into spoken audio

The goal is to bridge real-time communication between deaf and hearing people.

IMPORTANT PRODUCT DIRECTION

This is a prototype MVP, but core functionality must actually work.

Do not overbuild.

Do not generate fake-only demo flows if real browser or API functionality can be implemented.

Prioritize a working end-to-end communication loop:

speech input -> transcription -> captions -> avatar signing simulation -> typed reply -> spoken output

The product should be usable enough to demo publicly and share on LinkedIn.

TECH STACK

Use:

- React frontend

- Supabase or Lovable Cloud for authentication and database

- secure server functions / edge functions for external API calls

- mobile-friendly responsive design

- never expose API keys in frontend code

Use these implementation choices:

1. Speech-to-text:

- Use OpenAI speech-to-text for transcription

- Create a secure server/edge function for speech transcription

- Capture microphone audio from the browser and send it securely for transcription

- Prefer real functionality, not just mocked output

2. Text-to-speech:

- Use OpenAI text-to-speech as the primary provider

- If OpenAI TTS is not configured, use browser speechSynthesis as a fallback so the feature still works

- The typed response must be converted into audible speech and played in the browser

3. Avatar:

- Use Ready Player Me for avatar generation / character basis

- Use Three.js for rendering and animation

- The avatar must be animated, not static

- The avatar must move continuously and respond to transcript updates

- It should simulate signing gestures using hand, arm, and upper-body motion

- It should be structured in a way that can later be replaced by a more advanced sign-language engine

- For this MVP, simulate signing behavior inspired by American Sign Language style gesture patterns

- Do not build a static placeholder box

- Do not make the avatar look dead, frozen, or decorative only

IMPLEMENTATION REQUIREMENTS FOR REAL FUNCTIONALITY

AUTHENTICATION

Allow:

- Sign up with Google

- Sign up with email

- Sign in with Google

- Sign in with email

After first sign-up, collect only:

- Full name

- Country

- State

- Age range

- Preferred sign language

Do NOT collect gender.

Keep onboarding short and simple.

DATABASE TABLES

Create the following database tables:

- profiles

- sessions

- feedback

Suggested fields:

profiles:

- id

- full_name

- email

- country

- state

- age_range

- preferred_sign_language

- created_at

sessions:

- id

- user_id

- started_at

- ended_at

- status

- transcript_summary or transcript_preview if needed

- created_at

feedback:

- id

- user_id

- session_id

- rating

- feedback_text

- created_at

Store only lightweight MVP data.

Do not build full transcript archive playback yet.

LANDING PAGE

Before authentication, create a simple landing page for HearMi.

The landing page should feel calm, modern, inclusive, and accessibility-focused.

LANDING PAGE SECTIONS

1. Hero Section

Show:

- Product name: HearMi

- Tagline: Your phone becomes your ears and voice in real-time conversations.

- Short description:

  HearMi helps bridge conversations between deaf and hearing people through live captions, a signing avatar, and spoken typed replies.

- Buttons:

  - Try the demo

  - Sign in

2. How It Works

Explain clearly in 3 steps:

1. Start listening

2. Read captions or watch the sign avatar

3. Type your response and HearMi speaks it aloud

3. Who It’s For

Show clearly:

- Deaf or hard-of-hearing individuals

- People communicating with deaf users

- Schools

- Hospitals

- Public services

- Everyday conversation settings

4. Final CTA

Button:

- Start using HearMi

LANDING PAGE VISUAL DIRECTION

The landing page should not look like a cliché flashy SaaS product.

Avoid:

- heavy gradients

- glassmorphism

- crypto/fintech dashboard styling

- excessive decorative visuals

- overly marketing-style sections

Instead make it feel like:

- a practical accessibility tool

- calm, trustworthy, human-centered

- simple and easy to understand quickly

If a visual is added to the hero section, use something subtle and relevant such as:

- a clean illustration of conversation flow

- a minimal avatar plus caption panel concept

- a simple accessibility-themed visual

Do not clutter the landing page.

MAIN APP FLOW

After sign in / onboarding, users should go directly into the core HearMi experience.

MAIN COMMUNICATION SCREEN

Create one main communication dashboard with these elements:

- Start Listening button

- End Session button

- Animated sign-avatar panel

- Live captions panel

- Text input box for user reply

- Speak button

LAYOUT HIERARCHY

Top section:

- animated sign-avatar panel

Middle section:

- large live captions area

Bottom section:

- text input field

- Speak button

The captions area must be highly prominent.

The screen should feel clear, focused, and usable on both desktop and mobile.

SPEECH LISTENING FLOW

When the user clicks Start Listening:

1. Request microphone permission

2. Use browser microphone capture

3. Capture audio input while listening is active

4. Send captured audio securely to an OpenAI speech-to-text handler

5. Return transcript text in near real time

6. Display transcript text live in the captions panel

7. Trigger avatar gesture animation whenever transcript text updates

MICROPHONE HANDLING

Use proper browser microphone access.

Request permission clearly.

Handle denied access gracefully.

Ensure the user sees listening state clearly.

If needed, use browser media APIs to capture microphone audio before sending it to the transcription backend.

OPENAI SPEECH-TO-TEXT

Create a secure server/edge function such as:

- speechToText

Requirements:

- accepts audio input from the browser

- sends audio to OpenAI transcription

- returns transcript text

- supports frequent updates suitable for a live caption experience

- structure code cleanly for maintainability

- add comments showing where API keys and endpoint configuration belong

Do not expose OpenAI keys in the frontend.

TEXT-TO-SPEECH FLOW

At the bottom of the screen, allow the user to type a response.

When the user clicks Speak:

1. validate that text is not empty

2. send the text to OpenAI text-to-speech

3. return playable audio

4. play it back in the browser

If OpenAI TTS is unavailable or not configured yet:

- use browser speechSynthesis as fallback

This fallback should be built in so the MVP still works.

OPENAI TEXT-TO-SPEECH

Create a secure server/edge function such as:

- textToSpeech

Requirements:

- accepts typed text

- returns playable speech audio

- plays speech in the browser

- structured cleanly so provider can be swapped later if needed

AVATAR REQUIREMENTS

This is critical.

Do NOT create:

- a static placeholder image

- a dead inactive avatar frame

- a decorative avatar that does not respond

Create a simple animated humanoid avatar using:

- Ready Player Me as the avatar foundation

- Three.js for rendering and animation

AVATAR BEHAVIOR REQUIREMENTS

The avatar must:

- be visibly animated

- move hands and arms

- gesture in a way that simulates signing

- animate continuously while speech is being processed

- react to transcript updates

- appear alive, responsive, and intentional

- not remain idle like a static model

The avatar should simulate sign-language-like behavior inspired by American Sign Language style motion patterns for MVP purposes.

For this MVP:

- the avatar does not need perfect linguistic ASL grammar

- but it must clearly look like it is attempting to sign

- use gesture mapping, looping hand motions, arm movements, and body emphasis to simulate sign delivery

- structure the code so a real sign-language animation engine or dataset can later replace the MVP gesture system

Avatar logic should be modular.

For example:

- transcript comes in

- transcript is chunked or interpreted

- gesture states are triggered

- avatar performs sign-like sequences

If possible:

- include a simple internal gesture mapping layer for common phrases or chunks

- allow transcript updates to trigger different gesture patterns

- create a believable signing simulation rather than random arm waving

Do not leave avatar behavior vague.

END SESSION FLOW

When End Session is clicked:

- stop listening

- stop the active session cleanly

- show a feedback modal

Feedback modal should ask:

- Rating from 1 to 5 stars

- Optional text input:

  “What should we improve?”

Save this feedback in the database.

Also save session metadata:

- session start

- session end

- status

Do not build session playback history yet.

ERROR HANDLING AND EDGE CASES

Handle these clearly and gracefully:

- microphone permission denied

- no internet connection

- OpenAI transcription failure

- OpenAI text-to-speech failure

- fallback to browser TTS when needed

- empty transcript

- user clicks Speak with empty input

- session starts but no speech is detected

- session ends unexpectedly

- loading states while transcribing

- loading states while generating speech

- avatar fails to load

- avatar load timeout

- transcription returns partial or delayed results

Show user-friendly messages.

Do not show raw technical errors to end users unless useful for debugging in development mode.

ACCESSIBILITY AND UX REQUIREMENTS

This product must feel:

- calm

- inclusive

- supportive

- trustworthy

- usable

- readable

- not flashy

Avoid typical SaaS aesthetics such as:

- heavy gradients

- glassmorphism

- cluttered cards

- overly decorative interface

- too many sections or controls

- visual noise

The design should resemble a practical accessibility tool.

DESIGN PRINCIPLES

- very simple layout

- large readable text

- large touch-friendly buttons

- high contrast

- plenty of whitespace

- minimal animations outside the avatar

- minimal visual noise

- clear hierarchy

- mobile-first responsiveness

- captions should always be easy to read

TYPOGRAPHY

Use Inter for captions and body text.

Typography requirements:

- caption font size should be large: minimum 18px to 24px

- comfortable line spacing

- clear readable weight

- strong contrast against background

UI PRIORITY ORDER

The visual priority should be:

1. Start Listening

2. Live captions

3. Avatar panel

4. Type-to-Speak input

5. End Session

The user should understand the app immediately.

COLOR / FEEL DIRECTION

Use a calm and clean palette.

Do not make it bland, but do not make it loud.

The interface should feel modern, clean, accessibility-first, and polished enough for a serious MVP demo.

Suggested direction:

- soft neutral background

- strong readable text contrast

- one calm primary brand accent

- subtle secondary accent

- accessible error and success states

Do not turn it into a generic dashboard.

FUNCTIONALITY NOTES

The MVP must work as a real prototype, not just a design.

Prioritize these working outcomes:

- authentication works

- onboarding works

- microphone permission works

- Start Listening begins speech capture

- transcript appears live in captions

- avatar loads and animates responsively

- typed response can be spoken aloud

- feedback modal works

- session metadata saves

- key error states are handled

CONSTRAINTS

Do NOT build:

- admin dashboard

- analytics dashboard

- complex settings page

- transcript playback archive

- complex personalization

- multiple avatar options

- advanced profile editing

- anything unrelated to the main communication flow

Keep it lean and focused.

CODE QUALITY REQUIREMENTS

Write clean, maintainable code.

Use modular structure.

Comment clearly where:

- OpenAI API keys should be configured

- transcription function is called

- text-to-speech function is called

- avatar gesture mapping can be improved later

- fallback browser TTS is used

- Ready Player Me avatar can be swapped or extended

Use clear naming throughout.

Do not generate messy or ambiguous code.

FINAL PRODUCT POSITIONING

This is not just a transcription tool.

This is a communication bridge for deaf–hearing interaction.

The final experience should feel like:

- a real accessibility product

- simple enough to test immediately

- strong enough to share publicly as a credible MVP

FINAL INSTRUCTION

Build HearMi as a clean, functional, accessibility-first MVP.

Do not cut corners on the core flow.

Make the most important things actually work.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://tryhearmi.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/54b864a0-d271-4621-a220-3b678267b5e3).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
