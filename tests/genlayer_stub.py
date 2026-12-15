"""Minimal local stub of the GenLayer SDK surface the contract uses.

Adapted from the MilestoneProof test stub. Lets the contract logic run
under plain CPython for unit tests. It models storage containers as
dict/list, decorators as identity, and the non-deterministic block as:
run the leader, then ask the validator to agree. Web fetch and LLM
output are configurable class attributes so tests can drive every
verdict path deterministically.

model_reply may also be a list, used as a queue: each exec_prompt call
pops the next reply. That lets a test give the leader and the validator
different verdicts and exercise the disagreement path.
"""
import sys
import types


class u256(int):
    pass


class Address(str):
    pass


class TreeMap(dict):
    pass


class DynArray(list):
    pass


def allow_storage(cls):
    return cls


class _UserError(Exception):
    pass


class _Return:
    def __init__(self, calldata):
        self.calldata = calldata


class _Response:
    def __init__(self, body: bytes):
        self.body = body


class _Web:
    page_text = "source page"
    last_url = None

    @classmethod
    def get(cls, url):
        cls.last_url = url
        return _Response(cls.page_text.encode("utf-8"))


class _Nondet:
    web = _Web
    model_reply = {"verdict": "CONFIRMED"}
    last_prompt = None

    @classmethod
    def exec_prompt(cls, prompt, response_format=None):
        cls.last_prompt = prompt
        if isinstance(cls.model_reply, list):
            return cls.model_reply.pop(0)
        return cls.model_reply


class _VM:
    UserError = _UserError
    Return = _Return

    @staticmethod
    def run_nondet_unsafe(leader_fn, validator_fn):
        result = leader_fn()
        if not validator_fn(_Return(result)):
            raise _UserError("validators disagreed")
        return result


class _Message:
    sender_address = Address("0x1111111111111111111111111111111111111111")


def _identity(fn):
    return fn


class _Public:
    view = staticmethod(_identity)
    write = staticmethod(_identity)


class _Contract:
    pass


class _GL:
    Contract = _Contract
    public = _Public
    message = _Message
    vm = _VM
    nondet = _Nondet


def install():
    module = types.ModuleType("genlayer")
    module.gl = _GL
    module.u256 = u256
    module.Address = Address
    module.TreeMap = TreeMap
    module.DynArray = DynArray
    module.allow_storage = allow_storage
    module.__all__ = ["gl", "u256", "Address", "TreeMap", "DynArray", "allow_storage"]
    sys.modules["genlayer"] = module
    return module
