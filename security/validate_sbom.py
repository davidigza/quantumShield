"""Optional offline check against pinned official CycloneDX 1.6 JSON schemas."""
from hashlib import sha256
import json
from pathlib import Path

from jsonschema import Draft7Validator
from referencing import Registry, Resource

HASHES = {
    "bom-1.6": "3e92dddbc30cf7f6a02b80f0942b1a4cfd4fb1c26f1dfc4310afa9d613cafb93",
    "jsf-0.82": "8bae002c25e723db7ee1f26afde680ae1a2b1a8f6b4b4b0fd65dc3becb090aae",
    "spdx": "baa9d3bd1ed57b6751b0887edead6b5063ff53ff7429cf85d476c6c94af0166e",
}


def validator():
    schemas = {}
    registry = Registry()
    for name, digest in HASHES.items():
        data = Path("target/research/cyclonedx", name + ".schema.json").read_bytes()
        if sha256(data).hexdigest() != digest:
            raise ValueError(f"Unexpected schema: {name}")
        schema = json.loads(data)
        schemas[name] = schema
        registry = registry.with_resource(schema["$id"], Resource.from_contents(schema))
    return Draft7Validator(schemas["bom-1.6"], registry=registry)


if __name__ == "__main__":
    check = validator()
    for name in ("wasm-build", "npm-dev"):
        path = Path("target", name + ".cdx.json")
        check.validate(json.loads(path.read_bytes()))
        print(path, "passed structural schema validation")
