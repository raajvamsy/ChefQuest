import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Privacy policy" };

export default function Page() {
  return (
    <LegalPage title="Privacy policy" updated="December 24, 2026">

          <p>
            This Privacy Policy describes Our policies and procedures on the collection, use and disclosure 
            of Your information when You use the Service and tells You about Your privacy rights and how the 
            law protects You.
          </p>

          <p>
            <strong>ChefQuest uses Google OAuth only for user authentication. We do not track, store, or share 
            any personal information beyond what is necessary for authentication purposes.</strong>
          </p>

          <h2>What We Collect</h2>
          
          <h3>Google Sign-In Information</h3>
          <p>
            When you sign in with Google, we collect only the following information:
          </p>
          <ul>
            <li><strong>Email address</strong> - Used to identify your account</li>
            <li><strong>Name</strong> - Used to personalize your experience</li>
            <li><strong>Profile picture</strong> - Used to display your avatar (optional)</li>
          </ul>

          <h3>Recipe and Cooking Data</h3>
          <p>
            When you use ChefQuest, we store:
          </p>
          <ul>
            <li>Recipes you search for and view</li>
            <li>Recipes you save to collections</li>
            <li>Cooking session data (when you use cooking mode)</li>
            <li>Your dietary preferences (vegetarian/non-vegetarian)</li>
          </ul>
          <p>
            <strong>This data is stored solely to provide you with a personalized cooking experience and is never 
            shared with third parties.</strong>
          </p>

          <h2>What We Don&apos;t Track</h2>
          <ul>
            <li>We do not use cookies for tracking purposes</li>
            <li>We do not use analytics tools to track your behavior</li>
            <li>We do not sell or share your data with advertisers</li>
            <li>We do not track your location</li>
            <li>We do not access your camera or photos without your explicit permission when using AI features</li>
          </ul>

          <h2>How We Use Your Information</h2>
          <p>We use your information only to:</p>
          <ul>
            <li>Authenticate your identity when you sign in</li>
            <li>Provide personalized recipe recommendations</li>
            <li>Save your recipe collections and preferences</li>
            <li>Enable cooking mode features (step-by-step guidance, timers)</li>
            <li>Improve our AI-powered recipe generation</li>
          </ul>

          <h2>Camera and Image Access</h2>
          <p>
            ChefQuest includes AI-powered features that can analyze images:
          </p>
          <ul>
            <li>Camera access is only requested when you choose to use visual validation features</li>
            <li>Images are processed in real-time and are not stored on our servers</li>
            <li>You can use ChefQuest without ever granting camera access</li>
          </ul>

          <h2>Data Storage</h2>
          <p>
            Your data is stored in a Postgres database run by our hosting provider. We implement 
            industry-standard security measures to protect your information.
          </p>

          <h2>Third-Party Services</h2>
          <p>We use the following third-party services:</p>
          <ul>
            <li><strong>Google OAuth</strong> - For authentication only</li>
            <li><strong>Our database host</strong> - For secure data storage</li>
            <li><strong>Groq and Google Gemini AI</strong> - For recipe generation and search (no personal data is sent)</li>
            <li><strong>Google Gemini AI</strong> - For photo checks during cooking. If you choose to take a photo, it is sent to check that step and is not stored by ChefQuest</li>
            <li><strong>Pexels</strong> - For recipe photos</li>
            <li><strong>Vercel Analytics</strong> - For anonymous page and speed statistics</li>
          </ul>

          <h2>Your Rights</h2>
          <p>You have the right to:</p>
          <ul>
            <li>Access your personal data</li>
            <li>Delete your account and all associated data</li>
            <li>Export your data</li>
            <li>Opt out of any service at any time</li>
          </ul>

          <h2>Children&apos;s Privacy</h2>
          <p>
            Our Service does not address anyone under the age of 13. We do not knowingly collect 
            personally identifiable information from anyone under the age of 13.
          </p>

          <h2>Changes to This Privacy Policy</h2>
          <p>
            We may update Our Privacy Policy from time to time. We will notify You of any changes by 
            posting the new Privacy Policy on this page and updating the &quot;Last updated&quot; date.
          </p>

          <h2>Contact Us</h2>
          <p>
            If you have any questions about this Privacy Policy, you can contact us at:{" "}
            <a href="mailto:support@chefquest.com">
              support@chefquest.com
            </a>
          </p>

    </LegalPage>
  );
}
