from typing import Dict, List, Literal, Optional

try:
    from pydantic import BaseModel, Field, field_validator
except ImportError:  # Fallback if pydantic is not installed in a minimal Python test env
    class BaseModel:  # type: ignore[no-redef]
        def __init__(self, **data: object) -> None:
            for k, v in data.items():
                setattr(self, k, v)

    def Field(*args: object, **kwargs: object) -> object:  # type: ignore[no-redef]
        return kwargs.get("default", None)

    def field_validator(*args: object, **kwargs: object):  # type: ignore[no-redef]
        def decorator(fn: object) -> object:
            return fn
        return decorator


AlgorithmName = Literal["FIFO", "LRU", "LFU"]
WorkloadType = Literal["custom", "recency_biased", "frequency_skewed"]


class SimulationRequest(BaseModel):
    capacity: int = Field(..., ge=1, le=500, description="Cache capacity (>= 1)")
    sequence: List[str] = Field(..., description="Ordered list of cache keys")
    algorithms: List[AlgorithmName] = Field(
        default=["FIFO", "LRU", "LFU"],
        description="Algorithms to execute independently",
    )

    @field_validator("sequence")
    @classmethod
    def validate_sequence(cls, v: List[str]) -> List[str]:
        cleaned = [str(item).strip() for item in v if str(item).strip() != ""]
        if len(cleaned) > 10000:
            raise ValueError("Request sequence cannot exceed 10,000 items for step visualization.")
        return cleaned

    @field_validator("algorithms")
    @classmethod
    def validate_algorithms(cls, v: List[AlgorithmName]) -> List[AlgorithmName]:
        if not v:
            raise ValueError("Select at least one cache replacement algorithm.")
        seen = []
        for alg in v:
            if alg not in seen:
                seen.append(alg)
        return seen


class CacheItemSnapshot(BaseModel):
    key: str
    position: int
    freq: Optional[int] = None
    isEvictionCandidate: bool = False


class SimulationStep(BaseModel):
    step: int
    key: str
    status: Literal["HIT", "MISS"]
    cacheState: List[CacheItemSnapshot]
    frequencies: Optional[Dict[str, int]] = None
    evictedKey: Optional[str] = None
    insertedKey: Optional[str] = None
    explanation: str
    hitsSoFar: int
    missesSoFar: int
    evictionsSoFar: int
    hitRateSoFar: float


class AlgorithmSimulationResult(BaseModel):
    algorithm: AlgorithmName
    capacity: int
    totalRequests: int
    hits: int
    misses: int
    evictions: int
    hitRate: float
    missRate: float
    executionTimeMs: float
    avgTimePerRequestUs: float
    history: List[SimulationStep]


class SimulationResponse(BaseModel):
    capacity: int
    totalRequests: int
    sequence: List[str]
    results: Dict[AlgorithmName, AlgorithmSimulationResult]


class BenchmarkRequest(BaseModel):
    capacity: int = Field(..., ge=1, le=500)
    requestCount: int = Field(..., ge=10, le=50000)
    workloadType: Literal["recency_biased", "frequency_skewed"] = "recency_biased"
    repetitions: int = Field(default=5, ge=1, le=30)
    seed: Optional[int] = 42


class BenchmarkAlgorithmResult(BaseModel):
    algorithm: AlgorithmName
    capacity: int
    totalRequests: int
    hits: int
    misses: int
    evictions: int
    hitRate: float
    missRate: float
    totalExecutionTimeMs: float
    avgTimePerRequestUs: float
    repetitions: int


class BenchmarkResponse(BaseModel):
    workloadType: Literal["recency_biased", "frequency_skewed"]
    workloadLabel: str
    workloadDescription: str
    capacity: int
    requestCount: int
    repetitions: int
    sampleSequence: List[str]
    results: List[BenchmarkAlgorithmResult]
    bestAlgorithm: AlgorithmName
    analysisSummary: str
    environmentNote: str
