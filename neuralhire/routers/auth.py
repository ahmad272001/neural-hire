"""
NeuralHire — Auth Router
Handles company signup, login, and logout.
All routes: /api/v1/auth/*
"""
from fastapi import APIRouter, HTTPException, status
from ..models.company import CompanySignupRequest, CompanyLoginRequest
from ..services.auth_service import signup_company, login_company

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


@router.post("/signup", status_code=status.HTTP_201_CREATED)
async def signup(data: CompanySignupRequest):
    """
    Company registration.

    - Validates email uniqueness
    - Hashes password → stored in `credentials` collection
    - Generates unique API key → stored in `companies` collection
    - Sends welcome email with credentials + API key

    Returns: company_id, api_key, success message
    """
    try:
        result = await signup_company(data)
        return {
            "success": True,
            "message": "Account created. Check your email for your credentials and API key.",
            "company_id": result["company_id"],
            "api_key": result["api_key"],
        }
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        print(f"[ERROR] Signup failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Signup failed. Please try again.",
        )


@router.post("/login")
async def login(data: CompanyLoginRequest):
    """
    Company login.

    - Verifies email + password against `credentials` collection
    - Returns JWT access token

    Frontend: store token in localStorage as `nh_token`,
    send as `Authorization: Bearer <token>` on all protected requests.
    """
    try:
        result = await login_company(data.email, data.password)
        return result
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(e),
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        print(f"[ERROR] Login failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Login failed. Please try again.",
        )


@router.post("/logout")
async def logout():
    """
    Client-side logout instruction.
    JWT is stateless — just tells the frontend to clear the token.
    """
    return {"success": True, "message": "Logged out successfully"}
