from apscheduler.schedulers.blocking import BlockingScheduler
from apscheduler.triggers.cron import CronTrigger
import logging
from f1bets.pipeline.orchestrator import run_pipeline

logger = logging.getLogger(__name__)

scheduler = BlockingScheduler()


def scheduled_pipeline() -> None:
    logger.info("Running scheduled pipeline")
    try:
        run_pipeline()
        logger.info("Scheduled pipeline completed")
    except Exception as e:
        logger.error(f"Scheduled pipeline failed: {e}")


def start_scheduler() -> None:
    scheduler.add_job(
        scheduled_pipeline,
        trigger=CronTrigger(hour=3, minute=0),
        id='daily_pipeline',
        name='Daily F1 data pipeline',
        replace_existing=True
    )

    logger.info("Scheduler started. Pipeline will run daily at 3:00 AM")

    try:
        scheduler.start()
    except KeyboardInterrupt:
        logger.info("Scheduler stopped")


def run() -> None:
    start_scheduler()


if __name__ == "__main__":
    run()
