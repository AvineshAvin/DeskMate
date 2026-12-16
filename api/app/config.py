from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    embedding_model: str = "gemini-embedding-001"
    embedding_dim: int = 768

    database_url: str = "postgresql://deskmate_admin:deskmate_admin_pw@db:5432/deskmate"
    mcp_server_url: str = "http://mcp:8001/mcp"
    rag_similarity_threshold: float = 0.55

    whisper_model: str = "small"
    edge_tts_voice: str = "en-IN-NeerjaExpressiveNeural"


settings = Settings()
