package dev.cloudcompanion.android

import android.content.Intent
import android.net.Uri
import android.widget.ScrollView
import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.action.ViewActions.click
import androidx.test.espresso.action.ViewActions.scrollTo
import androidx.test.espresso.action.ViewActions.swipeUp
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.intent.Intents
import androidx.test.espresso.intent.Intents.intended
import androidx.test.espresso.intent.matcher.IntentMatchers.hasAction
import androidx.test.espresso.intent.matcher.IntentMatchers.hasData
import androidx.test.espresso.intent.matcher.IntentMatchers.hasExtra
import androidx.test.espresso.intent.matcher.IntentMatchers.hasType
import androidx.test.espresso.matcher.ViewMatchers.isDisplayed
import androidx.test.espresso.matcher.ViewMatchers.isAssignableFrom
import androidx.test.espresso.matcher.ViewMatchers.withText
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.hamcrest.Matchers.allOf
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class MainActivityLaunchTest {
  private lateinit var scenario: ActivityScenario<MainActivity>

  @Before
  fun launchActivity() {
    scenario = ActivityScenario.launch(MainActivity::class.java)
  }

  @After
  fun closeActivity() {
    scenario.close()
  }

  @Test
  fun releaseBundleRendersTheCompanionScreen() {
    onView(withText("Cloud Dev")).check(matches(isDisplayed()))
    onView(withText("Connect your account")).check(matches(isDisplayed()))
  }

  @Test
  fun instagramLinkOpensAnAndroidViewIntent() {
    Intents.init()
    try {
      onView(isAssignableFrom(ScrollView::class.java)).perform(swipeUp(), swipeUp())
      onView(withText("Instagram")).perform(scrollTo(), click())
      intended(hasAction(Intent.ACTION_VIEW))
      intended(
        allOf(
          hasAction(Intent.ACTION_VIEW),
          hasData(Uri.parse("https://www.instagram.com/")),
        ),
      )
    } finally {
      Intents.release()
    }
  }

  @Test
  fun screenshotShareOpensTheAndroidImageChooser() {
    Intents.init()
    try {
      onView(withText("Share companion screenshot")).perform(scrollTo(), click())
      intended(
        allOf(
          hasAction(Intent.ACTION_CHOOSER),
          hasExtra(
            Intent.EXTRA_INTENT,
            allOf(hasAction(Intent.ACTION_SEND), hasType("image/jpeg")),
          ),
        ),
      )
    } finally {
      Intents.release()
    }
  }
}
