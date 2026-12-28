"""
RAG module for Stock Pulse Lite.
Builds a FAISS vector store over documents/*.md and answers questions
with llama3.2:3b via Ollama. Returns answers with source citations.
"""
from pathlib import Path
from functools import lru_cache

from langchain_community.document_loaders import DirectoryLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_core.output_parsers import StrOutputParser

BASE_DIR = Path(__file__).resolve().parent.parent
DOCS_DIR = BASE_DIR / "documents"

EMBED_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
LLM_MODEL = "llama3.2:3b"


@lru_cache(maxsize=1)
def get_vectorstore():
    """Load documents, split, embed, and build a FAISS index (cached)."""
    loader = DirectoryLoader(
        str(DOCS_DIR),
        glob="*.md",
        loader_cls=TextLoader,
        loader_kwargs={"encoding": "utf-8"},
    )
    docs = loader.load()

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=600,
        chunk_overlap=80,
        separators=["\n## ", "\n### ", "\n\n", "\n", " "],
    )
    chunks = splitter.split_documents(docs)

    # Tag each chunk with its source filename for citations
    for chunk in chunks:
        src = Path(chunk.metadata.get("source", "unknown")).name
        chunk.metadata["source_name"] = src

    embeddings = HuggingFaceEmbeddings(model_name=EMBED_MODEL)
    return FAISS.from_documents(chunks, embeddings)


def format_docs(docs):
    return "\n\n".join(
        f"[{d.metadata.get('source_name', 'unknown')}]\n{d.page_content}"
        for d in docs
    )


PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        "You are a retail analytics assistant for Stock Pulse Lite. "
        "If the user just says hello or small talk, reply briefly with a friendly greeting and ask what they want to know about the project. "
        "Otherwise, answer ONLY using the provided context from the project's domain documents. "
        "If the context does not contain the answer, say clearly that the project documents do not cover it — do not invent facts. "
        "Cite the source file name in square brackets after each claim, e.g. [01_retail_kpis.md]. "
        "Important: the Online Retail II dataset contains no cost, stock-on-hand, or profit data — never claim to calculate profit. "
        "Keep the answer short and clear (3–6 sentences).",
    ),
    (
        "human",
        "Context:\n{context}\n\nQuestion: {question}",
    ),
])


@lru_cache(maxsize=1)
def get_chain():
    vectorstore = get_vectorstore()
    retriever = vectorstore.as_retriever(search_kwargs={"k": 4})
    llm = ChatOllama(model=LLM_MODEL, temperature=0.1)

    chain = (
        {
            "context": retriever | format_docs,
            "question": RunnablePassthrough(),
        }
        | PROMPT
        | llm
        | StrOutputParser()
    )
    return chain, retriever


_ANSWER_CACHE: dict[str, dict] = {}


def ask(question: str):
    key = question.strip().lower()
    if key in _ANSWER_CACHE:
        return _ANSWER_CACHE[key]

    chain, retriever = get_chain()
    docs = retriever.invoke(question)
    answer = chain.invoke(question)
    sources = sorted({d.metadata.get("source_name", "unknown") for d in docs})
    result = {"answer": answer.strip(), "sources": sources}
    _ANSWER_CACHE[key] = result
    return result