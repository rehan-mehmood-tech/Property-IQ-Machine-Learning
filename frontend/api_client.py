import os

import requests
import streamlit as st


class APIError(Exception):
    pass


def base_url():
    url = os.getenv("API_BASE_URL")
    if not url:
        try:
            url = st.secrets.get("API_BASE_URL")
        except FileNotFoundError:
            pass
    if not url:
        raise APIError("Set API_BASE_URL in the environment or Streamlit secrets.")
    return url.rstrip("/")


def request(path, *, payload=None, timeout=(3.05, 12)):
    try:
        url = base_url() + path
        response = (
            requests.get(url, timeout=timeout) if payload is None
            else requests.post(url, json=payload, timeout=timeout)
        )
        if response.status_code == 422:
            errors = response.json().get("detail", [])
            details = " · ".join(f"{item['loc'][-1]}: {item['msg']}" for item in errors)
            raise APIError(f"Check the submitted inputs. {details}")
        if response.status_code == 503:
            raise APIError("The backend is responding, but the model is unavailable.")
        if response.status_code >= 400:
            raise APIError(f"The backend returned HTTP {response.status_code}.")
        return response.json()
    except requests.Timeout as exc:
        raise APIError("The backend timed out. Retry in a moment.") from exc
    except (requests.RequestException, ValueError) as exc:
        raise APIError("Could not reach the PropertyIQ API. Check the API URL or retry.") from exc


@st.cache_data(ttl=30, show_spinner=False)
def health(url):
    return request("/health", timeout=(2, 4)).get("model_ready") is True


@st.cache_data(ttl=300, show_spinner=False)
def model_info(url):
    return request("/model-info")
