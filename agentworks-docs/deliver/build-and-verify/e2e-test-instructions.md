# End-to-End Test Instructions

## Purpose
Verify the complete customer purchase flow and admin stock/order reflection in Google Chrome (`channel: 'chrome'`) with zero browser console errors.

## Run E2E Tests
```bash
npm run test:e2e
```

## Isolation
- Uses `backend/e2e_server.py` on port `8001` backed by `backend/test_e2e.db` and Vite on port `5174`, leaving the development database `backend/take_ownership.db` untouched.
