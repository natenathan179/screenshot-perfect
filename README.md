# Screenshot Perfect

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/88f292ef-1f63-478f-ab98-7605a1f94368).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Website form email

Every form entry is saved in the admin Submissions inbox. After saving, the visitor's browser emails a copy to `sales@premiumpeptidelabz.com` through [Web3Forms](https://web3forms.com) (access key in `src/lib/formsubmit.ts`, managed from the Web3Forms dashboard of that inbox). The Cloudflare Worker cannot send email itself.
