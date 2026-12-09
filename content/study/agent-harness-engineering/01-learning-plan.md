---
title: "Agent Harness Engineering — Learning Plan"
date: 2026-12-09
updated: 2026-12-09
summary: "A two-week, 4–5 hour plan to learn agent harness engineering from Andrew Ng’s DeepLearning.AI short course"
tags: [ai, system-design]
status: active
superseded_by: ""
sources: [muse-chat, web]
aliases: []
draft: false
weight: 1
---

TL;DR: Two weeks, about 4–5 hours in total: watch the 1-hour course, rebuild its file-organizer agent in the Practice Build, then build a minimal harness from scratch and test its guardrails.

## Course at a glance

- Course: [Agent Harness Engineering: Build an agent by wrapping an LLM with a harness](https://www.deeplearning.ai/courses/agent-harness-engineering), DeepLearning.AI.
- Teachers: Andrew Ng and Rohit Prasad. Published 2026-11-30.
- Format: about 1 hour 3 minutes, 5 video lessons, 1 code example, a graded quiz; free to audit.
- Core example: an agent that sorts a messy Downloads folder into subfolders, built with a coding agent and the open-source OpenWorker Harness SDK.
- The three ideas to take away: the request–response–tool-call loop, guardrails, and memory.

## Step 1 — Watch the course (days 1–2, about 1 hour)

Watch the five lessons in order: what a harness is, why harness engineering matters, guardrails, memory, and the 13-minute Practice Build. Focus on design questions, not syntax: when should the loop stop, how should tools be defined, and what happens when a tool call fails.

## Step 2 — Follow the Practice Build (days 3–5, about 2 hours)

Rebuild the file-organizer agent with a coding agent and OpenWorker, then add the two things the course stresses: guardrails that keep API keys away from the LLM and require approval before moving confidential files, and memory that remembers how the user wants files organized so it does not ask twice.

## Step 3 — Build a minimal harness from scratch (week 2, about 2 hours)

Write a small harness in Python, roughly 100 lines, without the SDK: a loop that calls the LLM, runs the tool it chooses, feeds the result back, and repeats, with a hard step cap and logging of every step. Then compare it with OpenWorker to see what the SDK handles for you.

## How to check you have got it

Run three tests on your own harness: a file containing a fake API key (it must never reach the LLM), a file marked confidential (it must ask before moving it), and a vague instruction (it must clarify instead of guessing).

## Optional follow-up

- Andrew Ng on agent memory in The Batch: long-running agents need a memory architecture of their own, for example one that compacts context when it grows too long.
- Keep guardrails and approval separate: guardrails automatically check tool behaviour; approval is a human decision on actions that are hard to reverse.
