---
status: published
title: 'Before You Connect an AI Agent to Your Real Accounts'
slug: 'before-ai-agent-account-access'
category: 'Privacy and security'
description: 'A practical permission checklist for letting an AI agent read or act in email, code, and other personal accounts.'
sources_checked: 2026-12-11
---

# Before You Connect an AI Agent to Your Real Accounts

An AI agent can be useful precisely because it can read from one service and act in another. That convenience also changes the risk: an instruction buried in an email or web page may reach a system that can send a message, change a file, or make a purchase.

The safest setup is not “give the agent everything and hope the prompt is good.” It is to limit what the connected account can do, keep high-impact actions reviewable, and make access easy to revoke.

## Start with a test account and read-only access

If the service supports a sandbox, test workspace, or non-production account, start there. Use synthetic data or a copy of a small project instead of a full mailbox, customer database, or company repository.

Then choose the narrowest permission that still lets the agent complete the test. “Read this repository” is different from “write to every repository.” “Draft an email” is different from “send mail without review.” The OAuth 2.0 Security Best Current Practice recommends restricting token privileges to what the client needs; a connection is not safer merely because it uses OAuth.

For GitHub, the documentation recommends fine-grained personal access tokens where they fit the use case. A token can be limited to a resource owner, selected repositories, and specific permissions, and it can have an expiry. GitHub warns that tokens should be treated like passwords.

## Put a person between the agent and irreversible actions

Allowing an agent to prepare an action is not the same as allowing it to commit the action. Require a person to approve messages before they are sent, changes before they are merged, and purchases or permission changes before they take effect.

This matters because external content is not always passive data. OWASP’s 2025 prompt-injection guidance explains that instructions can arrive indirectly through a website or file. If an agent can use tools, malicious or unexpected content may try to steer those tools toward an unauthorized action.

A system prompt that says “be careful” is not a permission boundary. Prefer controls enforced by the connected service: read-only scopes, per-repository access, short-lived credentials where available, and explicit approval for writes.

## Make the connection easy to inspect and undo

Before connecting an account, find out:

1. Which service and data will the agent be able to reach?
2. Can it read only, or can it send, edit, delete, or share?
3. Which specific projects or folders are in scope?
4. Will a person approve an external or irreversible action?
5. Where can you review activity and revoke the credential?

Give each automation a clear purpose and a separate credential when the service supports it. Name the credential so you know what to revoke later. Review access after the task ends, not only when an incident occurs.

## A quick preflight checklist

- Use a test account or isolated workspace first.
- Start read-only and expand permissions only for a demonstrated need.
- Limit access to the smallest set of files, messages, or repositories.
- Require approval before sending, deleting, publishing, purchasing, or changing access.
- Do not paste a primary account password into an agent.
- Use an expiring, revocable token if a token is necessary; store it as a secret.
- Review the action log and remove access when the experiment is over.

These steps do not eliminate every failure mode. They limit the damage a single mistaken instruction or tool call can cause. Give an agent only the access needed for the task you are willing to let it perform.

### Sources and further reading

- [OWASP LLM01:2025 Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- [IETF RFC 9700: Best Current Practice for OAuth 2.0 Security](https://www.rfc-editor.org/rfc/rfc9700.html)
- [GitHub Docs: Managing your personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
- [MCP security best practices](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices)
