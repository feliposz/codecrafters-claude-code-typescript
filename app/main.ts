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

const availableTools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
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
  },
  {
    "type": "function",
    "function": {
      "name": "Write",
      "description": "Write content to a file",
      "parameters": {
        "type": "object",
        "required": ["file_path", "content"],
        "properties": {
          "file_path": {
            "type": "string",
            "description": "The path of the file to write to"
          },
          "content": {
            "type": "string",
            "description": "The content to write to the file"
          }
        }
      }
    }
  },
];

async function agentLoop(client: OpenAI, model: string, prompt: string) {
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt }
  ];

  while (true) {
    const response = await client.chat.completions.create({
      model: model,
      messages: messages,
      tools: availableTools,
    });

    if (!response.choices || response.choices.length === 0) {
      throw new Error("no choices in response");
    }

    messages.push(response.choices[0].message)

    if (response.choices[0].message.tool_calls) {
      for (const tool_call of response.choices[0].message.tool_calls) {
        const f = tool_call as OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall
        let content = null;
        switch (f.function.name) {
          case "Read":
            content = await handleRead(f.function.arguments)
            break;
          case "Write":
            content = await handleWrite(f.function.arguments)
            break;
          default:
            console.error(`unknown function: ${f.function.name}`);
        }
        if (content) {
          messages.push({
            "role": "tool",
            "tool_call_id": f.id,
            "content": content
          });
        }
      }
    } else {
      console.log(response.choices[0].message.content);
    }

    if (response.choices[0].finish_reason === "stop") {
      break;
    }
  }
}

interface ReadArgs {
  file_path: string;
}

interface WriteArgs {
  file_path: string;
  content: string;
}

async function handleRead(argStr: string): Promise<string> {
  try {
    const args = JSON.parse(argStr) as ReadArgs;
    const file = Bun.file(args.file_path);
    const content = await file.text();
    return content;
  } catch (e) {
    console.error(`handleRead: ${e}`)
    return "error reading file";
  }
}

async function handleWrite(argStr: string): Promise<string> {
  try {
    const args = JSON.parse(argStr) as WriteArgs;
    const file = Bun.file(args.file_path);
    await Bun.write(file, args.content, { mode: 0o644, createPath: true });
    return args.content;
  } catch (e) {
    console.error(`handleWrite: ${e}`)
    return "error writing file";
  }
}

main();

