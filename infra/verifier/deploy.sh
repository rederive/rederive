#!/bin/sh
# Deploy the remote verifier to the AWS account your credentials point at. Needs: sam, node, openssl.
# The seed is generated here and goes only into the Judge function. The caller's token is written to
# ~/.rederive/verifier-token (mode 600) so you can hand it to whatever should be allowed to ask.
set -eu
cd "$(dirname "$0")"; ROOT=../..
STACK=${1:-rdv-verifier}
rm -rf build && mkdir -p build/judge build/runner
(cd "$ROOT" && npx esbuild infra/verifier/judge.mjs --bundle --platform=node --format=esm --target=node22 --external:@aws-sdk/* --outfile=infra/verifier/build/judge/index.mjs --log-level=warning)
(cd "$ROOT" && npx esbuild infra/verifier/runner.mjs --bundle --platform=node --format=esm --target=node22 --outfile=infra/verifier/build/runner/index.mjs --log-level=warning)
mkdir -p "$HOME/.rederive"; TOKEN_FILE="$HOME/.rederive/verifier-token"
[ -s "$TOKEN_FILE" ] || (umask 077; openssl rand -hex 32 > "$TOKEN_FILE")
sam deploy --stack-name "$STACK" --template-file template.yaml --resolve-s3 --capabilities CAPABILITY_IAM --no-confirm-changeset --no-fail-on-empty-changeset \
  --parameter-overrides "Seed=$(openssl rand -hex 32)" "Token=$(cat "$TOKEN_FILE")" >/dev/null
URL=$(sam list stack-outputs --stack-name "$STACK" --output json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).find(o=>o.OutputKey==="Url").OutputValue))')
node "$ROOT/dist/cli.cjs" setup --verifier "$URL" --token-file "$TOKEN_FILE" >/dev/null 2>&1 && echo "Remembered by rdv setup: rdv replay now asks it." || echo "To have rdv use it: rdv setup --verifier $URL"
echo "Verifier: $URL"
echo "Token:    $TOKEN_FILE (not shown)"
echo "Try it:   rdv replay"
