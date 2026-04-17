import OpenAI from "openai";
import Bun from "bun";

async function main() {
  const [, , flag, prompt] = process.argv;
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.LOCAL_MODEL ?? "anthropic/claude-haiku-4.5";
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  await agentLoop(client, model, prompt);
}

const availableTools: OpenAI.Chat.Completions.ChatCompletionTool[] = [{
  "type": "function",
  "function": {
    "name": "Read",
    "description": "Read and return the contents of a file",
    "parameters": {
      "type": "object",
      "properties": {
        "file_path": {
          "type": "string",
          "description": "The path to the file to read"
        }
      },
      "required": ["file_path"]
    }
  }
}];

async function agentLoop(client: OpenAI, model: string, prompt: string) {
  const response = await client.chat.completions.create({
    model: model,
    messages: [{ role: "user", content: prompt }],
    tools: availableTools,
  });

  if (!response.choices || response.choices.length === 0) {
    throw new Error("no choices in response");
  }

  if (response.choices[0].message.tool_calls) {
    for (const tool_call of response.choices[0].message.tool_calls) {
      const f = tool_call as OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall
      switch (f.function.name) {
        case "Read":
          await handleRead(f.function.arguments)
          break;
        default:
          console.error(`unknown function: ${f.function.name}`);
      }
    }
  } else {
    console.log(response.choices[0].message.content);
  }
}

interface ReadArgs {
  file_path: string
}

async function handleRead(argStr: string) {
  try {
    const args = JSON.parse(argStr) as ReadArgs;
    const file = Bun.file(args.file_path);
    const content = await file.text();
    console.log(content);
  } catch (e) {
    console.error(`handleRead: ${e}`)
  }
}

main();

