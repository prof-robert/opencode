import { expect, test } from "bun:test"
import { AzureAuthPlugin } from "@/plugin/azure"

const pluginInput = {
  client: {} as never,
  project: {} as never,
  directory: "",
  worktree: "",
  experimental_workspace: { register() {} },
  serverUrl: new URL("https://example.com"),
  $: {} as never,
}

function makeHookInput(overrides: { npm?: string; reasoning?: boolean }) {
  return {
    sessionID: "s",
    agent: "a",
    provider: {} as never,
    message: {} as never,
    model: {
      providerID: "my-azure",
      api: {
        id: "gpt-5",
        url: "https://my-resource.openai.azure.com",
        npm: overrides.npm ?? "@ai-sdk/openai-compatible",
      },
      capabilities: {
        reasoning: overrides.reasoning ?? true,
        temperature: false,
        attachment: true,
        toolcall: true,
        input: { text: true, audio: false, image: false, video: false, pdf: false },
        output: { text: true, audio: false, image: false, video: false, pdf: false },
        interleaved: false,
      },
    } as never,
  }
}

function makeHookOutput() {
  return { temperature: 0, topP: 1, topK: 0, maxOutputTokens: 8192 as number | undefined, options: {} as Record<string, unknown> }
}

test("converts max_tokens to max_completion_tokens for openai-compatible reasoning models", async () => {
  const hooks = await AzureAuthPlugin(pluginInput)
  const out = makeHookOutput()
  await hooks["chat.params"]!(makeHookInput({ npm: "@ai-sdk/openai-compatible", reasoning: true }), out)
  expect(out.maxOutputTokens).toBeUndefined()
  expect(out.options["max_completion_tokens"]).toBe(8192)
})

test("converts when reasoningEffort is set but capabilities.reasoning is false (config-defined model)", async () => {
  const hooks = await AzureAuthPlugin(pluginInput)
  const out = { ...makeHookOutput(), options: { reasoningEffort: "medium" } as Record<string, unknown> }
  await hooks["chat.params"]!(makeHookInput({ npm: "@ai-sdk/openai-compatible", reasoning: false }), out)
  expect(out.maxOutputTokens).toBeUndefined()
  expect(out.options["max_completion_tokens"]).toBe(8192)
})

test("keeps max_tokens for non-reasoning models with no reasoningEffort", async () => {
  const hooks = await AzureAuthPlugin(pluginInput)
  const out = makeHookOutput()
  await hooks["chat.params"]!(makeHookInput({ npm: "@ai-sdk/openai-compatible", reasoning: false }), out)
  expect(out.maxOutputTokens).toBe(8192)
  expect(out.options["max_completion_tokens"]).toBeUndefined()
})

test("does not touch @ai-sdk/azure (it handles max_completion_tokens internally)", async () => {
  const hooks = await AzureAuthPlugin(pluginInput)
  const out = makeHookOutput()
  await hooks["chat.params"]!(makeHookInput({ npm: "@ai-sdk/azure", reasoning: true }), out)
  expect(out.maxOutputTokens).toBe(8192)
  expect(out.options["max_completion_tokens"]).toBeUndefined()
})

test("skips when maxOutputTokens is already undefined", async () => {
  const hooks = await AzureAuthPlugin(pluginInput)
  const out = { ...makeHookOutput(), maxOutputTokens: undefined }
  await hooks["chat.params"]!(makeHookInput({ npm: "@ai-sdk/openai-compatible", reasoning: true }), out)
  expect(out.maxOutputTokens).toBeUndefined()
  expect(out.options["max_completion_tokens"]).toBeUndefined()
})
