package dev.cloudcompanion.android

import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.NoMatchingViewException
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.action.ViewActions.click
import androidx.test.espresso.action.ViewActions.swipeUp
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.intent.Intents
import androidx.test.espresso.intent.Intents.intended
import androidx.test.espresso.intent.matcher.IntentMatchers.hasAction
import androidx.test.espresso.intent.matcher.IntentMatchers.hasData
import androidx.test.espresso.matcher.ViewMatchers.isDisplayed
import androidx.test.espresso.matcher.ViewMatchers.withId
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
    waitForCompanionScreen()
    onView(withText("Cloud Dev")).check(matches(isDisplayed()))
    onView(withText("Connect your account")).check(matches(isDisplayed()))
  }

  @Test
  fun instagramLinkOpensAnAndroidViewIntent() {
    waitForCompanionScreen()
    Intents.init()
    try {
      onView(withId(android.R.id.content)).perform(swipeUp(), swipeUp())
      onView(withText("Instagram")).perform(click())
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
    waitForCompanionScreen()
    Intents.init()
    try {
      onView(withId(android.R.id.content)).perform(swipeUp(), swipeUp())
      onView(withText("Share companion screenshot")).perform(click())
      waitForChooserIntent()
    } finally {
      Intents.release()
    }
  }

  private fun waitForCompanionScreen() {
    val deadline = SystemClock.uptimeMillis() + 10_000
    while (SystemClock.uptimeMillis() < deadline) {
      try {
        onView(withText("Cloud Dev")).check(matches(isDisplayed()))
        return
      } catch (_: NoMatchingViewException) {
        SystemClock.sleep(100)
      }
    }
    onView(withText("Cloud Dev")).check(matches(isDisplayed()))
  }

  private fun waitForChooserIntent() {
    val deadline = SystemClock.uptimeMillis() + 10_000
    var lastFailure: AssertionError? = null
    while (SystemClock.uptimeMillis() < deadline) {
      try {
        intended(hasAction(Intent.ACTION_CHOOSER))
        return
      } catch (error: AssertionError) {
        lastFailure = error
        SystemClock.sleep(100)
      }
    }
    throw lastFailure ?: AssertionError("The Android image chooser did not open")
  }
}
