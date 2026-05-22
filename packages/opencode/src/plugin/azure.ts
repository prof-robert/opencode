import type { Hooks, PluginInput } from "@opencode-ai/plugin"

export async function AzureAuthPlugin(_input: PluginInput): Promise<Hooks> {
  const prompts = []
  if (!process.env.AZURE_RESOURCE_NAME) {
    prompts.push({
      type: "text" as const,
      key: "resourceName",
      message: "Enter Azure Resource Name",
      placeholder: "e.g. my-models",
    })
  }

  return {
    auth: {
      provider: "azure",
      methods: [
        {
          type: "api",
          label: "API key",
          prompts,
        },
      ],
    },
    "chat.params": async (input, output) => {
      // @ai-sdk/openai-compatible always emits max_tokens, but Azure (and other
      // OpenAI-compatible endpoints) reject that field for reasoning models and
      // require max_completion_tokens instead. The compatible SDK has no built-in
      // rename logic, so we move the value into providerOptions where the SDK
      // spreads it as a raw body field, and clear maxOutputTokens to suppress
      // the max_tokens key. (@ai-sdk/azure handles this automatically via its
      // internal OpenAIChatLanguageModel logic and doesn't need this workaround.)
      if (input.model.api.npm !== "@ai-sdk/openai-compatible") return
      // Check capabilities.reasoning OR whether transform.ts already set
      // reasoningEffort (which it does for gpt-5+ models by ID, regardless of
      // whether the config entry has "reasoning: true").
      if (!input.model.capabilities.reasoning && !output.options["reasoningEffort"]) return
      if (output.maxOutputTokens == null) return
      output.options["max_completion_tokens"] = output.maxOutputTokens
      output.maxOutputTokens = undefined
    },
  }
}
