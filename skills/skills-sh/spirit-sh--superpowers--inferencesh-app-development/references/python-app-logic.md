# Python App Logic (inference.py)

`inference.py` holds the app class.

## Structure

```python
from inferencesh import BaseApp, BaseAppInput, BaseAppOutput
from pydantic import Field

class AppSetup(BaseAppInput):  # a change re-runs setup
    model_id: str = Field(default="gpt2", description="Model to load")
    precision: str = Field(default="fp16", description="Model precision")

class AppInput(BaseAppInput):
    prompt: str = Field(description="What to generate")
    style: str = Field(default="modern", description="Style")

class AppOutput(BaseAppOutput):
    result: str = Field(description="Generated output")

class App(BaseApp):
    async def setup(self, config: AppSetup):  # worker start or config change
        from transformers import AutoModel
        self.model = AutoModel.from_pretrained(config.model_id)

    async def run(self, input_data: AppInput) -> AppOutput:  # each request
        return AppOutput(result="done")

    async def unload(self):  # shutdown
        pass

    async def on_cancel(self):  # user cancel; MUST return fast
        self.cancel_flag = True
        return True
```

## Field types

| Type | Use |
|---|---|
| `str`, `int`, `float`, `bool` | Basic |
| `File` | File in/out; `.path` = local path |
| `Optional[T]` | Nullable |
| `List[T]` | Array |
| `Literal["a", "b"]` | Enum dropdown |

## Files

Input files download and output files upload automatically.
```python
image_path = input_data.image.path
return AppOutput(image=File(path="/tmp/output.png"))
```

## One-of inputs (anyOf + x-promoted)

For one of several inputs (for example text or a file), show top-level UI toggles:
```python
class AppInput(BaseAppInput):
    texts: Optional[List[str]] = Field(
        default=None, json_schema_extra={"x-promoted": True}, description="Texts to process.")
    texts_file: Optional[File] = Field(
        default=None, json_schema_extra={"x-promoted": True}, description="File with one text per line.")
    model_config = {
        "json_schema_extra": {
            "anyOf": [
                {"properties": {"texts": {"not": {"type": "null"}}}},
                {"properties": {"texts_file": {"not": {"type": "null"}}}}
            ]
        }
    }
```
1. Make both fields `Optional` with `default=None`.
2. `"x-promoted": True` makes a field a primary UI input.
3. `model_config["json_schema_extra"]["anyOf"]` requires min one non-null field.
4. Check at runtime too: `if not input_data.texts and not input_data.texts_file: raise ValueError(...)`.

## Multi-function apps

An output class with `output_meta` MUST extend `BaseAppOutput`. With `BaseModel`, `output_meta` is dropped without an error.

```python
class GreetInput(BaseAppInput):
    name: str = Field(default="World", description="Name to greet")
class GreetOutput(BaseAppOutput):
    message: str = Field(description="Greeting message")
class ReverseInput(BaseAppInput):
    text: str = Field(description="Text to reverse")
class ReverseOutput(BaseAppOutput):
    reversed_text: str = Field(description="Reversed text")

class App(BaseApp):
    async def run(self, input_data: GreetInput) -> GreetOutput:  # default
        return GreetOutput(message=f"Hello, {input_data.name}!")

    async def greet(self, input_data: GreetInput) -> GreetOutput:
        return GreetOutput(message=f"Welcome, {input_data.name}!")

    async def reverse(self, input_data: ReverseInput) -> ReverseOutput:
        return ReverseOutput(reversed_text=input_data.text[::-1])
```

- A method is a function if it is public (no `_` prefix), has input and return type hints, and uses Pydantic models.
- Call it with `"function": "reverse"` in the request body.
- Without `function`, `run` runs. To change it, set `default_function: greet` in `inf.yml`.
