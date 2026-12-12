---
status: published
title: "Opera's WebMCP Bet: Let the Website Declare the Tools"
slug: 'opera-webmcp-declared-tools'
category: 'Browser platform'
description: 'Opera now lets its built-in AI use tools a page declares through WebMCP, a draft web standard, instead of guessing around the interface. Permission still belongs to the user.'
sources_checked: 2026-12-12
---

# Opera's WebMCP Bet: Let the Website Declare the Tools

When an AI assistant shops, books, or fills in a form for you, it usually has to guess. It reads the page like a person would, finds buttons, and hopes clicking them does what the label implies. A different path is available: the website can declare, in a standard way, what actions it actually offers — search this catalogue, add this to a cart, book this table — and the assistant can call those declared actions directly.

That declared-actions idea is **WebMCP**, a draft web standard proposed for standardization at the W3C. On December 10, 2026, Opera announced that its built-in AI now supports it across Opera One, Opera GX, Opera Air, and Opera Neon. Opera says it is the first browser company to let its built-in AI work with websites’ AI tools this way. That priority claim is Opera’s own; the mechanism, at least, is easy to inspect.

## What a page declares, and what it does not

In a WebMCP page, the site registers its available tools in the browser — Opera’s post names `modelContext.registerTool` as the registration call developers use. When you open such a page, Opera AI or Neon Chat can then use those tools when you ask: search a product catalogue and refine the results, book a table, or add something to a cart, without leaving the chat.

This is different from the better-known Model Context Protocol (MCP), where an AI system talks to a company’s backend server. WebMCP happens in the page you already have open. Opera states that its AI does not get access to your login or cookies through page tools; it uses what the site declared, alongside what it can already read on the page.

Sites can also register tools for local AI models, Opera says, after Web AI is turned on. How well that works in practice will depend on the models and the pages, which is a test each reader can run rather than a claim to take on trust.

## Permission stays with the person

Declaring a tool is not the same as being allowed to run it silently. Opera describes three layers of control:

- **Inspect.** A “Page tools” view in the chat shows the tools a page has declared, with settings to manage them.
- **Switch off per site.** “Turn off all” disables page tools for the site you are on, or untick individual tools.
- **Approve actions.** Tools that only read need no approval dance, but tools that do things — fill a form, add to a cart — ask for your permission each time by default. A global “Allow all” option exists if you would rather not be asked, and it can be switched back.

That default is the important sentence in the announcement. A website declaring a checkout tool should not turn your browser assistant into a checkout machine.

## How mature is it, honestly?

Still early. Opera itself notes that, as a new draft standard, not many web pages support WebMCP yet, and it points readers to demonstration pages and a small set of live sites. The WebMCP directory maintained by nekuda (checked December 12, 2026) describes broader support still in progress: Chrome and Edge testing in an origin trial, Brave behind a flag in Nightly, and no implementation yet in Firefox or Safari, with ChatGPT’s desktop app using WebMCP tools in its built-in browser since August 2026. Treat the directory as a map of declared tools, not as a census of the web.

The open question Opera raises — will AI bypass websites entirely, or become part of how you use them? — is genuinely undecided. WebMCP is one answer, and as of December 2026 it is a draft with a small but visible set of declaring sites. If you run a site, the practical move is smaller than the debate: list the two or three actions an assistant should be allowed to ask about, declare only those, and keep the consequential ones behind explicit confirmation.

### Sources and further reading

- [Opera: Opera is the first browser company to let its built-in AI work with websites’ AI tools through WebMCP (December 10, 2026)](https://blogs.opera.com/news/2026/12/opera-is-the-first-browser-company-to-let-its-built-in-ai-work-with-websites-ai-tools-through-webmcp/)
- [WebMCP Directory by nekuda (checked December 12, 2026)](https://webmcp.com)
