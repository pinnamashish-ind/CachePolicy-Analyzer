from fastapi import APIRouter, HTTPException

from backend.benchmarks.workloads import run_benchmark
from backend.models.schemas import (
    BenchmarkRequest,
    BenchmarkResponse,
    SimulationRequest,
    SimulationResponse,
)
from backend.services.simulator import run_simulation

router = APIRouter(prefix="/api", tags=["CachePolicyAnalyzer"])


@router.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "CachePolicyAnalyzer FastAPI Backend"}


@router.post("/simulate", response_model=SimulationResponse)
def simulate_cache(payload: SimulationRequest) -> dict[str, object]:
    try:
        return run_simulation(
            capacity=payload.capacity,
            sequence=payload.sequence,
            algorithms=list(payload.algorithms),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/benchmark", response_model=BenchmarkResponse)
def benchmark_cache(payload: BenchmarkRequest) -> dict[str, object]:
    try:
        return run_benchmark(
            capacity=payload.capacity,
            request_count=payload.requestCount,
            workload_type=payload.workloadType,
            repetitions=payload.repetitions,
            seed=payload.seed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
